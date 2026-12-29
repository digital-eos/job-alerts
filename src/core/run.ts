import { config } from "../config.js";
import type { Store } from "../store/store.js";
import type { Digest } from "../mail/render.js";
import { collect } from "./collect.js";
import { evaluate } from "./filter.js";
import { slug } from "./text.js";
import type { JobSource, Match, SourceReport } from "./types.js";

export interface RunResult { sent: boolean; reason: string; matches: Match[]; reports: SourceReport[] }

interface Deps {
  sources: JobSource[];
  store: Store;
  send: (digest: Digest) => Promise<void>;
  env: Record<string, string | undefined>;
  now?: Date;
  dry?: boolean;
}

/** Deux clés : l'annonce elle-même, et la même offre publiée sur un autre site. */
const keysOf = (m: Match) => [`seen:${m.sourceId}:${m.id}`, `seen:fp:${slug(m.company)}:${slug(m.title)}`];

export async function run({ sources, store, send, env, now = new Date(), dry = false }: Deps): Promise<RunResult> {
  if (!dry && !(await store.lock("lock:run", 300)))
    return { sent: false, reason: "une exécution est déjà en cours", matches: [], reports: [] };
  try {
    const collected = await collect(sources, env);
    const reports = collected.map((c) => c.report);

    const candidates: Match[] = collected.flatMap(({ source, jobs }) =>
      jobs.flatMap((job) => {
        const verdict = evaluate(job, now);
        return verdict ? [{ ...job, ...verdict, sourceId: source.id, sourceName: source.name }] : [];
      }));
    candidates.sort((a, b) => b.score - a.score || (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));

    const known = await store.existing(candidates.flatMap(keysOf));
    const quota = { "part-time": config.maxPerSection, contract: config.maxPerSection };
    const matches = candidates.filter((m) => {
      const keys = keysOf(m);
      if (keys.some((k) => known.has(k)) || quota[m.section] <= 0) return false;
      quota[m.section]--;
      keys.forEach((k) => known.add(k));
      return true;
    });

    // Une panne est signalée une fois, puis rappelée au plus tous les 7 jours.
    const failed = reports.filter((r) => r.status === "failed");
    const alerted = await store.existing(failed.map((r) => `down:${r.id}`));
    const newFailures = failed.filter((r) => !alerted.has(`down:${r.id}`));

    const monday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: config.timeZone }).format(now) === "Mon";
    const reason = matches.length ? "nouvelles offres" : newFailures.length ? "source en panne" : monday ? "bilan du lundi" : "";
    if (dry || !reason) return { sent: false, reason: reason || "rien de nouveau", matches, reports };

    await send({ matches, reports, now });
    // Après l'envoi seulement : si Gmail échoue, les offres repartent demain.
    await store.remember(matches.flatMap(keysOf), config.seenTtlDays * 86_400);
    await store.remember(newFailures.map((r) => `down:${r.id}`), 7 * 86_400);
    return { sent: true, reason, matches, reports };
  } finally {
    if (!dry) await store.unlock("lock:run").catch(() => {});
  }
}
