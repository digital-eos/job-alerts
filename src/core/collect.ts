import { config } from "../config.js";
import type { Job, JobSource, SourceReport } from "./types.js";
import { isHttpUrl } from "./text.js";

export interface Collected { source: JobSource; jobs: Job[]; report: SourceReport }

/** Interroge toutes les sources. L'échec de l'une n'affecte jamais les autres. */
export async function collect(sources: JobSource[], env: Record<string, string | undefined>): Promise<Collected[]> {
  const ids = sources.map((s) => s.id);
  const twice = ids.find((id, i) => ids.indexOf(id) !== i);
  if (twice) throw new Error(`Deux sources ont le même id : ${twice}`);

  const disabled = new Set((env.DISABLED_SOURCES ?? "").split(",").map((s) => s.trim()).filter(Boolean));
  const results: Collected[] = new Array(sources.length);
  let next = 0;
  const worker = async () => {
    while (next < sources.length) {
      const i = next++;
      results[i] = await runOne(sources[i]!, env, disabled);
    }
  };
  await Promise.all(Array.from({ length: Math.min(config.sourceConcurrency, sources.length) }, worker));
  return results;
}

async function runOne(source: JobSource, env: Record<string, string | undefined>, disabled: Set<string>): Promise<Collected> {
  const done = (status: SourceReport["status"], jobs: Job[], detail?: string): Collected =>
    ({ source, jobs, report: { id: source.id, name: source.name, status, count: jobs.length, detail } });

  if (disabled.has(source.id)) return done("skipped", [], "désactivée");
  const missing = (source.requiredEnv ?? []).filter((k) => !env[k]);
  if (missing.length) return done("skipped", [], `variable manquante : ${missing.join(", ")}`);

  const timeoutMs = source.timeoutMs ?? 45_000;
  const signal = AbortSignal.timeout(timeoutMs);
  let onAbort!: () => void;
  const timeout = new Promise<never>((_, reject) => {
    onAbort = () => reject(new Error(`délai de ${timeoutMs / 1000} s dépassé`));
    signal.addEventListener("abort", onAbort);
  });
  try {
    // La course protège même d'une source qui ignorerait le signal.
    const raw = await Promise.race([source.fetchJobs({ signal, env }), timeout]);
    const jobs = raw.filter((j) => j.id && j.title && isHttpUrl(j.url));
    // Zéro offre exploitable : le format a sans doute changé, il faut le dire.
    return jobs.length ? done("ok", jobs) : done("failed", [], "aucune offre lisible reçue");
  } catch (e) {
    return done("failed", [], e instanceof Error ? e.message : String(e));
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}
