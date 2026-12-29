import { setTimeout as sleep } from "node:timers/promises";

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** GET avec nouvelles tentatives sur les erreurs passagères. */
export async function get(
  url: string,
  opts: { signal?: AbortSignal; headers?: Record<string, string>; retries?: number; baseDelayMs?: number } = {},
): Promise<Response> {
  const { signal, headers, retries = 2, baseDelayMs = 1000 } = opts;
  const host = new URL(url).host; // jamais l'URL complète dans une erreur : elle peut contenir une clé
  for (let attempt = 0; ; attempt++) {
    let failure: string;
    let wait = baseDelayMs * 2 ** attempt;
    try {
      const res = await fetch(url, { signal, headers: { "user-agent": "job-alerts/1.0 (personal)", ...headers } });
      if (res.ok) return res;
      await res.body?.cancel();
      failure = `HTTP ${res.status} (${host})`;
      if (!RETRYABLE.has(res.status)) throw new HttpError(failure);
      const after = Number(res.headers.get("retry-after"));
      if (after > 0) wait = Math.min(after * 1000, 15_000);
    } catch (e) {
      if (e instanceof HttpError || signal?.aborted) throw e;
      failure = `réseau : ${host} injoignable`;
    }
    if (attempt >= retries) throw new HttpError(failure);
    await sleep(wait, undefined, { signal });
  }
}

export class HttpError extends Error {}
