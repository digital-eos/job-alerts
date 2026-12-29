import { createHash, timingSafeEqual } from "node:crypto";
import { run } from "../src/core/run.js";
import { gmailSender } from "../src/mail/gmail.js";
import { sources } from "../src/sources/index.js";
import { RedisStore } from "../src/store/redis.js";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Appelé par Vercel Cron. Ajoute ?dry=1 pour voir le résultat sans rien envoyer. */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`)))
    return Response.json({ error: "non autorisé" }, { status: 401 });

  const dry = new URL(request.url).searchParams.get("dry") === "1";
  try {
    const { sent, reason, matches, reports } = await run({
      sources, env: process.env, dry,
      store: RedisStore.fromEnv(process.env),
      send: dry ? async () => {} : gmailSender(process.env),
    });
    const summary = { sent, reason, count: matches.length, reports };
    console.log(JSON.stringify(summary));
    return Response.json(dry
      ? { ...summary, jobs: matches.map(({ title, company, url, section, score, location }) => ({ title, company, url, section, score, location })) }
      : summary);
  } catch (e) {
    console.error(e);
    return Response.json({ error: e instanceof Error ? e.message : "erreur" }, { status: 500 });
  }
}
