import type { AppConfig } from '../config';
import { GeminiProvider } from './gemini';
import type { LlmProvider } from './provider';

export * from './provider';

/** Builds the configured provider, or null in mock mode / unknown provider. */
export function createLlm(config: AppConfig, apiKey: string | undefined): LlmProvider | null {
  if (config.mock || !apiKey) return null;
  switch (config.llmProvider) {
    case 'gemini':
      return new GeminiProvider(apiKey, config.llmModel ?? 'gemini-3.5-flash-lite');
    default:
      console.warn(`Unknown LLM_PROVIDER "${config.llmProvider}" — running in demo (mock) mode.`);
      return null;
  }
}
