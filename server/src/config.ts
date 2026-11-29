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
  };
}
