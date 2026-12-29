import type { Store } from "./store.js";

const PREFIX = "job-alerts:";
type Command = (string | number)[];

/** Upstash Redis par son API REST, sans dépendance. */
export class RedisStore implements Store {
  constructor(private url: string, private token: string) {}

  static fromEnv(env: Record<string, string | undefined>): RedisStore {
    const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
    const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
    if (!url || !token) throw new Error("Redis non configuré : ajoute l'intégration Upstash Redis dans Vercel");
    return new RedisStore(url.replace(/\/$/, ""), token);
  }

  private async pipeline(commands: Command[]): Promise<unknown[]> {
    const out: unknown[] = [];
    for (let i = 0; i < commands.length; i += 200) {
      const res = await fetch(`${this.url}/pipeline`, {
        method: "POST",
        headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
        body: JSON.stringify(commands.slice(i, i + 200)),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Redis : HTTP ${res.status}`);
      for (const r of (await res.json()) as { result?: unknown; error?: string }[]) {
        if (r.error) throw new Error(`Redis : ${r.error}`);
        out.push(r.result);
      }
    }
    return out;
  }

  async existing(keys: string[]) {
    const found = await this.pipeline(keys.map((k) => ["EXISTS", PREFIX + k]));
    return new Set(keys.filter((_, i) => found[i] === 1));
  }
  async remember(keys: string[], ttl: number) {
    await this.pipeline(keys.map((k) => ["SET", PREFIX + k, 1, "EX", ttl]));
  }
  async lock(key: string, ttl: number) {
    return (await this.pipeline([["SET", PREFIX + key, 1, "NX", "EX", ttl]]))[0] === "OK";
  }
  async unlock(key: string) { await this.pipeline([["DEL", PREFIX + key]]); }
}
