import { describe, expect, it } from "vitest";
import { isEnglish } from "../src/core/text.js";
import type { Match } from "../src/core/types.js";
import { render } from "../src/mail/render.js";

const match = (title: string, description: string, section: Match["section"] = "contract"): Match => ({
  id: title, title, description, section, company: "Acme", url: "https://x.test/1", location: "LATAM",
  employmentType: "", tags: [], sourceId: "a", sourceName: "A", score: 0, locationUnclear: false,
});
const now = new Date("2026-12-29T12:00:00Z");
const ENGLISH = "OFFRES EN ANGLAIS", OTHER = "OFFRES DANS D'AUTRES LANGUES";

describe("langue", () => {
  it.each<[string, boolean]>([
    ["React Developer. We are looking for an engineer to join our team in Buenos Aires", true],
    ["Full Stack Developer. Buscamos una persona con experiencia en React para el equipo de producto", false],
    ["Desenvolvedor React. Você vai trabalhar com o time de produto", false],
    ["Développeur React. Nous cherchons une personne pour rejoindre le projet", false],
    ["Desarrolladora Web", false],
    ["React", true],
  ])("%s", (text, expected) => expect(isEnglish(text)).toBe(expected));
});

it("place les offres en anglais avant les autres", () => {
  const { text } = render({ now, reports: [], matches: [
    match("Oferta", "Buscamos una persona con experiencia en React para el equipo", "part-time"),
    match("Offer", "We are looking for you to join our team"),
  ] });
  const order = [ENGLISH, "- Offer", OTHER, "- Oferta"].map((s) => text.indexOf(s));
  expect(order).not.toContain(-1);
  expect(order).toEqual([...order].sort((a, b) => a - b));
});
it("n'affiche pas un groupe vide", () => {
  const { text } = render({ now, reports: [], matches: [match("Offer", "We are looking for you")] });
  expect(text).not.toContain(OTHER);
});
