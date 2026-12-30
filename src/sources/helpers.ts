import { XMLParser } from "fast-xml-parser";
import { get } from "../core/http.js";
import { decodeEntities } from "../core/text.js";
import type { Job, JobSource, SourceContext } from "../core/types.js";

type Common = Pick<JobSource, "id" | "name" | "requiredEnv" | "timeoutMs">;
/** null pour ignorer un élément (publicité, mentions légales). */
type Mapper<T> = (item: T) => Job | null;

interface Options<T> extends Common {
  urls: (env: SourceContext["env"]) => string[];
  headers?: (env: SourceContext["env"]) => Record<string, string>;
  /** Lit aussi les pages suivantes (`&page=2`…) de chaque URL, jusqu'à une page vide. */
  maxPages?: number;
  map: Mapper<T>;
}

function withPage(url: string, page: number): string {
  const u = new URL(url);
  u.searchParams.set("page", String(page));
  return u.href;
}

function build<T>(o: Options<T>, parse: (res: Response) => Promise<T[]>): JobSource {
  return {
    id: o.id, name: o.name, requiredEnv: o.requiredEnv, timeoutMs: o.timeoutMs,
    async fetchJobs({ signal, env }) {
      const jobs = new Map<string, Job>();
      const urls = o.urls(env);
      let failure: unknown, failures = 0;
      for (const url of urls) { // l'une après l'autre, pour ménager chaque site
        try {
          for (let page = 1; page <= (o.maxPages ?? 1); page++) {
            const items = await parse(await get(page > 1 ? withPage(url, page) : url, { signal, headers: o.headers?.(env) }));
            if (!items.length) break;
            for (const item of items) {
              const job = o.map(item);
              if (job) jobs.set(job.id, job);
            }
          }
        } catch (e) {
          if (signal.aborted) throw e;
          failure = e; failures++;
        }
      }
      if (failures === urls.length && failure) throw failure;
      return [...jobs.values()];
    },
  };
}

/** Source JSON. `items` extrait la liste de la réponse. */
export function jsonSource<T>(o: Options<T> & { items: (body: any) => T[] }): JobSource {
  return build(o, async (res) => {
    const items = o.items(await res.json());
    if (!Array.isArray(items)) throw new Error("format de réponse inattendu");
    return items;
  });
}

// processEntities coupé : le parseur limite le nombre d'entités, et les descriptions en contiennent des milliers.
const xml = new XMLParser({ processEntities: false, parseTagValue: false, ignoreAttributes: true });
export type RssItem = Record<string, string>;

/** Source RSS 2.0. Les champs arrivent en texte, entités décodées. */
export function rssSource(o: Options<RssItem>): JobSource {
  return build(o, async (res) => {
    const channel = xml.parse(await res.text())?.rss?.channel;
    if (!channel) throw new Error("flux RSS illisible");
    return [channel.item ?? []].flat().map((item: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(item)
        .filter((e): e is [string, string] => typeof e[1] === "string")
        .map(([k, v]) => [k, decodeEntities(v)])));
  });
}

export function toDate(v: unknown): Date | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? undefined : d;
}
