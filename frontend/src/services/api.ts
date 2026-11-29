// Typed client for the Haq Saathi backend. Extended in later phases.

export interface HealthResponse {
  ok: boolean;
  mock: boolean;
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await fetch('/api/health', { signal });
  if (!res.ok) throw new Error(`health_failed_${res.status}`);
  return (await res.json()) as HealthResponse;
}
