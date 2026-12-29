import { expect, it, vi } from "vitest";
import { run } from "../src/core/run.js";
import type { Job, JobSource } from "../src/core/types.js";
import { MemoryStore } from "../src/store/store.js";

const tuesday = new Date("2026-12-29T12:00:00Z"), monday = new Date("2026-12-28T12:00:00Z");
const job = (id: string, title = `React Developer ${id}`): Job => ({
  id, title, company: "Acme", url: `https://x.test/${id}`, description: "React", location: "Worldwide",
  employmentType: "Part Time", tags: [],
});
const src = (id: string, fetchJobs: JobSource["fetchJobs"], extra = {}): JobSource => ({ id, name: id, fetchJobs, ...extra });
const go = (sources: JobSource[], store = new MemoryStore(), send = vi.fn(async (_d: any) => {}), now = tuesday, env = {}) =>
  run({ sources, store, send, env, now }).then((r) => ({ ...r, send, store }));

it("n'envoie jamais deux fois la même offre", async () => {
  const s = [src("a", async () => [job("1")])];
  const first = await go(s);
  expect(first.sent).toBe(true);
  expect((await go(s, first.store)).sent).toBe(false);
});
it("fusionne la même offre publiée sur deux sites", async () => {
  const r = await go([src("a", async () => [job("1", "React Dev Developer")]), src("b", async () => [job("9", "React Dev  Developer")])]);
  expect(r.matches).toHaveLength(1);
});
it("réessaie le lendemain si l'email échoue", async () => {
  const store = new MemoryStore(), s = [src("a", async () => [job("1")])];
  await expect(go(s, store, vi.fn(async () => { throw new Error("smtp"); }))).rejects.toThrow("smtp");
  expect((await go(s, store)).matches).toHaveLength(1);
});
it("isole une source en panne et la signale une seule fois", async () => {
  const store = new MemoryStore();
  const s = [src("a", async () => { throw new Error("HTTP 500"); }), src("b", async () => [job("1")])];
  const r = await go(s, store);
  expect(r.matches).toHaveLength(1);
  expect(r.reports[0]).toMatchObject({ status: "failed", detail: "HTTP 500" });
  expect((await go(s, store)).sent).toBe(false);
});
it("coupe une source trop lente", async () => {
  const r = await go([src("a", () => new Promise(() => {}), { timeoutMs: 20 })]);
  expect(r.reports[0]!.status).toBe("failed");
});
it("ignore une source sans clé ou désactivée", async () => {
  const r = await go([src("a", async () => [job("1")], { requiredEnv: ["K"] }), src("b", async () => [job("2")])], undefined, undefined, tuesday, { DISABLED_SOURCES: "b" });
  expect(r.reports.map((x) => x.status)).toEqual(["skipped", "skipped"]);
  expect(r.sent).toBe(false);
});
it("envoie un bilan le lundi même sans offre", async () => {
  const s = [src("a", async () => [{ ...job("1"), employmentType: "Full-Time" }])];
  expect((await go(s, undefined, undefined, monday)).reason).toBe("bilan du lundi");
  expect((await go(s)).sent).toBe(false);
});
it("reporte le surplus à l'email suivant", async () => {
  const s = [src("a", async () => Array.from({ length: 30 }, (_, i) => job(String(i))))];
  const first = await go(s);
  expect(first.matches).toHaveLength(25);
  expect((await go(s, first.store)).matches).toHaveLength(5);
});
it("tient 60 sources", async () => {
  const r = await go(Array.from({ length: 60 }, (_, i) => src(`s${i}`, async () => [{ ...job(String(i)), employmentType: "Full-Time" }])));
  expect(r.reports.filter((x) => x.status === "ok")).toHaveLength(60);
});
it("n'exécute pas deux envois en même temps", async () => {
  const store = new MemoryStore(); await store.lock("lock:run");
  expect((await go([src("a", async () => [job("1")])], store)).sent).toBe(false);
});
