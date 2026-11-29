class DebouncedLogger {
  private lastLogTime: Map<string, number> = new Map();
  private minIntervalMs: number = 5000; // 5秒内相同日志不重复打印

  log(key: string, message: string, ...args: any[]): void {
    const now = Date.now();
    const lastTime = this.lastLogTime.get(key) || 0;

    if (now - lastTime >= this.minIntervalMs) {
      console.log(`[PaperTrail] ${message}`, ...args);
      this.lastLogTime.set(key, now);
    }
  }

  error(key: string, message: string, ...args: any[]): void {
    const now = Date.now();
    const lastTime = this.lastLogTime.get(key) || 0;

    if (now - lastTime >= this.minIntervalMs) {
      console.error(`[PaperTrail] ${message}`, ...args);
      this.lastLogTime.set(key, now);
    }
  }
}

const logger = new DebouncedLogger();

// ===================== 智能限流器（根据是否有 API Key 自动调整） =====================
class SmartRateLimiter {
  private lastRequestTime: number = 0;
  private hasApiKey: boolean = false;
  private consecutiveRateLimits: number = 0;
  private cooldownUntil: number = 0;

  getMinDelay(): number {
    // 如果在冷却期，返回更长的延迟
    if (this.cooldownUntil > Date.now()) {
      return 30000; // 30秒延迟
    }
    return this.hasApiKey ? 1000 : 3000;
  }

  setHasApiKey(value: boolean): void {
    this.hasApiKey = value;
  }

  recordRateLimit(): void {
    this.consecutiveRateLimits++;
    // 连续 3 次限速后，进入冷却期
    if (this.consecutiveRateLimits >= 3) {
      this.cooldownUntil = Date.now() + 300000; // 5分钟冷却
      logger.log("rate-limit-cooldown", `⚠️ 连续 ${this.consecutiveRateLimits} 次限速，进入 5 分钟冷却期`);
    }
  }

  resetRateLimit(): void {
    this.consecutiveRateLimits = 0;
  }

  async wait(): Promise<void> {
    const now = Date.now();
    const minDelay = this.getMinDelay();
    const scheduled = Math.max(now, this.lastRequestTime + minDelay);
    this.lastRequestTime = scheduled;
    if (scheduled > now) await new Promise(resolve => setTimeout(resolve, scheduled - now));
  }
}

export const smartLimiter = new SmartRateLimiter();

export async function fetchWithRateLimit(
  url: string,
  headers: Record<string, string>,
  usedApiKey: boolean,
  maxRetries: number = 2
): Promise<Response> {
  let lastError: Error | null = null;

  for (let i = 0; i <= maxRetries; i++) {
    await smartLimiter.wait();

    try {
      const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(12000)
      });

      if (res.status === 429) {
        smartLimiter.recordRateLimit();
        const waitTime = usedApiKey ? 30000 : 60000;

        if (i < maxRetries) {
          logger.log(`retry-${i}`, `Rate limited (429), waiting ${waitTime / 1000}s before retry ${i + 1}/${maxRetries}`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }
      } else {
        smartLimiter.resetRateLimit();
      }

      if (res.status >= 500 && res.status < 600 && i < maxRetries) {
        const waitTime = 5000 * Math.pow(2, i);
        logger.log(`server-error-${res.status}`, `Server error ${res.status}, retry ${i + 1}/${maxRetries} after ${waitTime}ms`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }

      return res;
    } catch (e) {
      lastError = e as Error;
      if (i < maxRetries) {
        const waitTime = 2000 * Math.pow(2, i);
        logger.log(`fetch-error`, `Request failed: ${lastError.message}, retry after ${waitTime}ms`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }

  throw lastError || new Error("Max retries exceeded");
}
