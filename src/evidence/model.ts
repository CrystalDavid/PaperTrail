import { sleep } from "../search/http.ts";

let hostConfig: any;

export function configureModel(config: any) {
  hostConfig = config;
}

function resolveSecretInput(value: any, config: any): string {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";

  if (value.source === "env" && typeof value.id === "string") {
    return process.env[value.id]?.trim() || config.env?.vars?.[value.id]?.trim() || "";
  }

  return "";
}

export async function callLLM(prompt: string, temperature = 0.3): Promise<string> {
  if (!hostConfig) {
    throw new Error("Plugin API not initialized");
  }

  try {
    const config = hostConfig;

    // Get the primary model configuration
    const configuredModel = config.agents?.defaults?.model;
    const primaryModel = (typeof configuredModel === "string" ? configuredModel : configuredModel?.primary) || "deepseek/deepseek-chat";
    const slash = primaryModel.indexOf("/");
    if (slash <= 0) throw new Error("Configure a provider/model ID for evidence verification");
    const provider = primaryModel.slice(0, slash);
    const model = primaryModel.slice(slash + 1);

    const providerConfig = config.models?.providers?.[provider];
    if (!providerConfig) {
      throw new Error(`Provider ${provider} not found in config`);
    }

    const baseUrl = providerConfig.baseUrl || (provider === "deepseek" ? "https://api.deepseek.com" : undefined);
    if (!baseUrl) throw new Error(`Configure a base URL for ${provider}`);
    const apiKey = resolveSecretInput(providerConfig.apiKey, config);
    if (!apiKey) {
      throw new Error(`API key for provider ${provider} could not be resolved`);
    }

    const requestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: "system",
            content: "You are a research verification expert. Respond with ONLY the requested JSON format, no markdown, no code blocks, no additional text.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: temperature,
        stream: false,
      }),
    };

    let response: Response | null = null;
    let lastRequestError: any = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        response = await fetch(`${baseUrl}/chat/completions`, {
          ...requestInit,
          signal: AbortSignal.timeout(60000),
        });
        if (response.ok || (response.status < 500 && response.status !== 429)) break;
        lastRequestError = new Error(`LLM API returned retryable HTTP ${response.status}`);
      } catch (error: any) {
        lastRequestError = error;
      }
      if (attempt < 3) await sleep(1000 * attempt);
    }
    if (!response) {
      throw new Error(`LLM network request failed after 3 attempts: ${lastRequestError?.message || "unknown error"}`);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`LLM API returned ${response.status}: ${errorText.slice(0, 200)}`);
    }

    // Always read as text first to handle both SSE and JSON
    const text = (await response.text()).replace(/^\uFEFF/, "");

    // Try to parse as SSE format first
    if (text.includes("data: ")) {
      const lines = text.split("\n");
      let fullContent = "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;

        const jsonStr = line.slice(6).trim(); // Remove "data: " prefix
        if (jsonStr === "[DONE]") break;
        if (jsonStr === "") continue;

        try {
          const chunk = JSON.parse(jsonStr);

          // Try different response formats
          const delta = chunk.choices?.[0]?.delta?.content ||
                       chunk.choices?.[0]?.message?.content ||
                       "";

          if (delta) {
            fullContent += delta;
          }
        } catch (e) {
          // Skip invalid JSON chunks
        }
      }

      if (fullContent) {
        return fullContent.trim();
      }

      // If no content found in SSE, log the response for debugging
      console.error(`No content in SSE response. Full response: ${text.slice(0, 1000)}`);
      throw new Error(`Empty SSE response (no content generated)`);
    }

    // Try to parse as standard JSON
    try {
      const data = JSON.parse(text);
      const content = data.choices?.[0]?.message?.content;

      if (typeof content === 'string') {
        return content.trim();
      }

      throw new Error(`No content in JSON response: ${JSON.stringify(data).slice(0, 500)}`);
    } catch (parseErr: any) {
      console.error(`Failed to parse response as JSON: ${parseErr.message}`);
      throw new Error(`Unexpected API response format: ${text.slice(0, 500)}`);
    }
  } catch (err: any) {
    console.error(`LLM call failed: ${err.message}, stack: ${err.stack?.slice(0, 200)}`);
    throw new Error(`LLM_CALL_FAILED: ${err.message}`);
  }
}
