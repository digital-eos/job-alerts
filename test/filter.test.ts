import { describe, expect, it } from "vitest";
import { evaluate } from "../src/core/filter.js";
import type { Job } from "../src/core/types.js";

const now = new Date("2026-12-29T12:00:00Z");
const job = (o: Partial<Job>): Job => ({
  id: "1", title: "Full Stack Developer", company: "Acme", url: "https://x.test/1",
  description: "React and TypeScript", location: "Worldwide", employmentType: "", tags: [],
  publishedAt: new Date("2026-12-28T12:00:00Z"), ...o,
});
const section = (o: Partial<Job>) => evaluate(job(o), now)?.section ?? null;

describe("filtre", () => {
  it.each<[string, Partial<Job>, string | null]>([
    ["type temps partiel", { employmentType: "Part Time" }, "part-time"],
    ["temps partiel dans le titre", { title: "Shopify Developer (Part-Time)", employmentType: "Full-Time" }, "part-time"],
    ["20 heures par semaine", { description: "React, 20 hours per week" }, "part-time"],
    ["fourchette 10-20 hrs/week", { description: "React, 10-20 hrs/week" }, "part-time"],
    ["15h/week", { description: "React 15h/week" }, "part-time"],
    ["contrat", { employmentType: "Contractor" }, "contract"],
    ["temps plein qui cite part-time", { employmentType: "Full-Time", description: "React. Part-time staff get benefits." }, null],
    ["40 h avec 5 h de réunions", { description: "React, 40 hours per week, 5 hours per week of meetings" }, null],
    ["temps plein", { employmentType: "Full-Time" }, null],
    ["temps plein avec quelques heures citées", { employmentType: "Full-Time", description: "React, 10 hours per week of overlap" }, null],
    ["contrat à temps plein", { employmentType: "Contractor", description: "React. Remote, full-time contractor" }, null],
    ["contrat à 40 h", { employmentType: "Contractor", description: "React. 40 hours per week" }, null],
    ["contrat « Jornada Full Time »", { employmentType: "Contractor", description: "React. Jornada Full Time" }, null],
    ["contrat à temps partiel ou plein", { employmentType: "Contractor", description: "React. Hours: part-time or full-time" }, "contract"],
    ["contrat explicitement pas à temps plein", { employmentType: "Contractor", description: "React. This is not a full-time role" }, "contract"],
    ["WordPress dans le titre", { title: "WordPress Developer", employmentType: "Part Time" }, null],
    ["WordPress dans la description", { employmentType: "Part Time", description: "React, Shopify and WordPress" }, null],
    ["Java dans les tags", { employmentType: "Part Time", tags: ["Java-Developer"] }, null],
    ["Java dans la description", { employmentType: "Part Time", description: "React with a Java backend" }, null],
    ["JavaScript n'est pas Java", { employmentType: "Part Time", description: "React, JavaScript, Java Script" }, "part-time"],
    ["US only", { employmentType: "Part Time", description: "React. US only." }, null],
    ["citoyenneté américaine", { employmentType: "Part Time", description: "React. US citizens required" }, null],
    ["lieu fermé", { employmentType: "Part Time", location: "Germany" }, null],
    ["LATAM malgré « US only »", { employmentType: "Part Time", location: "LATAM", description: "React. US only clients" }, "part-time"],
    ["« contact us only » n'est pas un lieu", { employmentType: "Part Time", description: "React. You can contact us only by email" }, "part-time"],
    ["Sudamérica", { employmentType: "Freelance", location: "Centroamérica, Sudamérica" }, "contract"],
    ["commercial", { title: "Sales Engineer", employmentType: "Part Time" }, null],
    ["hors technologies", { title: "Ruby Developer", description: "Rails", employmentType: "Part Time" }, null],
    ["trop ancienne", { employmentType: "Part Time", publishedAt: new Date("2026-11-01") }, null],
  ])("%s", (_, o, expected) => expect(section(o)).toBe(expected));

  it.each([
    "Desarrolladora Web", "Programador Web", "Programadora Web", "Programador/a Web",
    "Ingeniero de Software", "Ingeniera de Software", "Ingeniero/a de Software", "Ingeniero(a) de Software",
    "Web Developers", "Software Engineers",
  ])("accepte le titre « %s »", (title) => expect(section({ title, employmentType: "Part Time" })).toBe("part-time"));
  it.each(["Ingeniero Civil", "Sales Engineers", "Customer Success Engineer - AI SaaS"])("refuse le titre « %s »", (title) =>
    expect(section({ title, employmentType: "Part Time" })).toBe(null));

  it("signale un lieu inconnu", () =>
    expect(evaluate(job({ employmentType: "Part Time", location: "" }), now)?.locationUnclear).toBe(true));
  it("classe Shopify et logistique devant", () =>
    expect(evaluate(job({ employmentType: "Part Time", description: "Shopify WMS" }), now)!.score)
      .toBeGreaterThan(evaluate(job({ employmentType: "Part Time" }), now)!.score));
});
