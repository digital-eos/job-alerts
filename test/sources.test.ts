import { afterEach, expect, it, vi } from "vitest";
import { getonboard } from "../src/sources/getonboard.js";
import { himalayas } from "../src/sources/himalayas.js";
import { remoteok } from "../src/sources/remoteok.js";
import { remotive } from "../src/sources/remotive.js";
import { weworkremotely } from "../src/sources/weworkremotely.js";
import { sources } from "../src/sources/index.js";
import { get } from "../src/core/http.js";
import { render } from "../src/mail/render.js";
import { RedisStore } from "../src/store/redis.js";
import { GET } from "../api/cron.js";

const ctx = { signal: new AbortController().signal, env: {} };
const reply = (body: string, status = 200) => vi.stubGlobal("fetch", vi.fn(async (_u: any, _i?: any) => new Response(body, { status })));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("ids uniques", () => expect(new Set(sources.map((s) => s.id)).size).toBe(sources.length));

it("lit Himalayas", async () => {
  reply(JSON.stringify({ jobs: [{ title: "Dev", companyName: "A", employmentType: "Part Time", minSalary: 800, maxSalary: 1200, currency: "USD",
    locationRestrictions: ["Argentina", "Brazil"], description: "<p>React &amp; Node</p>", pubDate: 1798500000, applicationLink: "https://himalayas.app/x", guid: "g" }] }));
  expect((await himalayas.fetchJobs(ctx))[0]).toMatchObject({ id: "g", description: "React & Node", location: "Argentina, Brazil", publishedAt: new Date(1798500000000) });
  const url = new URL(String(vi.mocked(fetch).mock.calls[0]![0]));
  expect(url.searchParams.get("employment_type")).toBe("Part Time,Contractor");
});
it("lit les pages suivantes jusqu'à une page vide", async () => {
  vi.stubGlobal("fetch", vi.fn(async (u: any) => {
    const p = new URL(String(u)).searchParams, page = Number(p.get("page") ?? 1);
    return Response.json({ jobs: page > 2 ? [] : [{ guid: `${p.get("q")}-${page}`, title: "Dev", applicationLink: "https://himalayas.app/x" }] });
  }));
  const jobs = await himalayas.fetchJobs(ctx);
  const queries = new Set(jobs.map((j) => j.id.slice(0, -2))).size;
  expect(jobs).toHaveLength(queries * 2);
  expect(fetch).toHaveBeenCalledTimes(queries * 3);
});
it("lit Get on Board : pays, régions, et ignore le présentiel", async () => {
  const named = (...n: string[]) => ({ data: n.map((name) => ({ attributes: { name } })) });
  const item = (id: string, a: object) => ({ id, links: { public_url: `https://www.getonbrd.com/jobs/${id}` }, attributes: {
    title: "Dev", remote: true, description: "<p>React</p>", published_at: 1798500000, company: { data: { attributes: { name: "A" } } },
    modality: { data: { attributes: { name: "Freelance" } } }, tags: named("Node.js"), ...a } });
  vi.stubGlobal("fetch", vi.fn(async (u: any) => Response.json({ data: new URL(String(u)).searchParams.has("page") ? [] : [
    item("a", { remote_modality: "fully_remote" }),
    item("b", { remote_modality: "remote_local", location_regions: named("Sudamérica"), location_tenants: named("Mexico") }),
    item("c", { remote: false, remote_modality: "hybrid" }),
  ] })));
  const jobs = await getonboard.fetchJobs(ctx);
  expect(jobs.map((j) => [j.id, j.location])).toEqual([["a", "Worldwide"], ["b", "Sudamérica, Mexico"]]);
  expect(jobs[0]).toMatchObject({ company: "A", employmentType: "Freelance", tags: ["Node.js"], url: "https://www.getonbrd.com/jobs/a" });
});
it("lit Remotive", async () => {
  reply(JSON.stringify({ jobs: [{ id: 5, title: "Dev", company_name: "A", url: "https://remotive.com/x", job_type: "part_time", candidate_required_location: "Worldwide", salary: "", tags: ["react"], description: "<p>x</p>", publication_date: "2026-12-17T08:53:56" }] }));
  expect((await remotive.fetchJobs(ctx))[0]).toMatchObject({ id: "5", employmentType: "part time", location: "Worldwide", salary: undefined });
});
it("lit Remote OK et saute les mentions légales", async () => {
  reply(JSON.stringify([{ last_updated: 1, legal: "x" }, { id: "7", position: "Dev", company: "B", tags: ["react"], description: "<b>x</b>", location: "", salary_min: 0, salary_max: 0, url: "https://remoteok.com/7", date: "2026-12-28T00:00:00+00:00" }]));
  const jobs = await remoteok.fetchJobs(ctx);
  expect(jobs).toHaveLength(1);
  expect(jobs[0]!.salary).toBeUndefined();
});
it("lit We Work Remotely, même avec des milliers d'entités", async () => {
  const body = "&lt;p&gt;React &amp;amp; Node&lt;/p&gt;".repeat(5000);
  const item = `<item><media:content url="x" type="image/png"/><title>Lemon.io: Senior React: Full-stack</title><region>Anywhere in the World</region><country></country><skills>React, AWS</skills><type>Contract</type><description>${body}</description><pubDate>Tue, 22 Dec 2026 18:58:07 +0000</pubDate><guid>https://weworkremotely.com/remote-jobs/a</guid><link>https://weworkremotely.com/remote-jobs/a?x=1&amp;y=2</link></item>`;
  reply(`<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${item}</channel></rss>`);
  const [j] = await weworkremotely.fetchJobs(ctx);
  expect(j).toMatchObject({ company: "Lemon.io", title: "Senior React: Full-stack", employmentType: "Contract", tags: ["React", "AWS"] });
  expect(j!.description.startsWith("React & Node React")).toBe(true);
});
it("réessaie après une erreur 503, pas après une 404", async () => {
  const f = vi.fn().mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValue(new Response("ok"));
  vi.stubGlobal("fetch", f);
  await get("https://x.test", { baseDelayMs: 1 });
  expect(f).toHaveBeenCalledTimes(2);
  reply("", 404);
  await expect(get("https://x.test/?key=SECRET")).rejects.toThrow("HTTP 404 (x.test)");
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("neutralise le HTML des annonces dans l'email", () => {
  const { html } = render({ now: new Date(), reports: [], matches: [{ id: "1", title: "<script>x</script>", company: "A", url: 'https://x.test/"onclick', description: "", location: "", employmentType: "", tags: [], sourceId: "a", sourceName: "A", section: "part-time", score: 1, locationUnclear: true }] });
  expect(html).not.toContain("<script>");
  expect(html).not.toContain('/"onclick');
});
it("parle à Redis", async () => {
  reply(JSON.stringify([{ result: 1 }, { result: 0 }]));
  expect(await new RedisStore("https://r.test", "t").existing(["a", "b"])).toEqual(new Set(["a"]));
});
it("refuse un appel sans le bon secret", async () => {
  expect((await GET(new Request("https://x.test/api/cron"))).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "s");
  expect((await GET(new Request("https://x.test/api/cron", { headers: { authorization: "Bearer no" } }))).status).toBe(401);
  expect((await GET(new Request("https://x.test/api/cron", { headers: { authorization: "Bearer s" } }))).status).toBe(500); // autorisé, mais Redis absent
});
