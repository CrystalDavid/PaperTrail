import { configureModel } from "./evidence/model.ts";
import { configureWorkspace } from "./storage/workspace.ts";
import { registerEvidenceTools } from "./sessions/tools.ts";
import { registerPaperTools } from "./search/tools.ts";

export default {
  id: "openclaw-evidence-tracker",
  name: "PaperTrail",
  description: "Search academic literature and verify claims against full-text evidence.",
  register(api: any) {
    const config = api.pluginConfig ?? api.config?.plugins?.entries?.["openclaw-evidence-tracker"]?.config ?? {};
    configureWorkspace(api.config?.agents?.defaults?.workspace);
    configureModel(api.config);
    registerEvidenceTools(api, config.semanticScholarApiKey);
    registerPaperTools(api, config);
  },
};
