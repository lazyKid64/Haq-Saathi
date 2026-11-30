import path from 'node:path';

/** Runtime configuration, read once from environment variables. Never log secrets. */
export interface AppConfig {
  port: number;
  llmProvider: string | null;
  llmModel: string | null;
  /** True when no LLM key is configured or MOCK_LLM=true — rule-based demo mode. */
  mock: boolean;
  staticDir: string;
  /** Requests per minute per IP on /api. */
  rateLimitPerMin: number;
  /**
   * Express "trust proxy": which proxies may tell us the visitor's real IP
   * (X-Forwarded-For), so rate limits apply per visitor, not per proxy.
   * Default 'loopback'; behind a host's load balancer (Render, Cloud Run) set
   * TRUST_PROXY=true or a hop count like 1.
   */
  trustProxy: boolean | number | string;
}

export function parseTrustProxy(raw: string | undefined): boolean | number | string {
  const v = raw?.trim();
  if (!v) return 'loopback';
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^\d+$/.test(v)) return Number(v);
  return v; // e.g. 'loopback, 10.0.0.0/8'
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const key = env.LLM_API_KEY?.trim();
  const forceMock = env.MOCK_LLM?.trim().toLowerCase() === 'true';
  return {
    port: Number(env.PORT) || 8080,
    llmProvider: env.LLM_PROVIDER?.trim() || null,
    llmModel: env.LLM_MODEL?.trim() || null,
    mock: forceMock || !key,
    staticDir: env.STATIC_DIR
      ? path.resolve(env.STATIC_DIR)
      : path.resolve(__dirname, '../../frontend/dist'),
    rateLimitPerMin: Number(env.RATE_LIMIT_PER_MIN) || 60,
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
  };
}
