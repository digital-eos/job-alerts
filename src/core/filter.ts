import type { Job, Section } from "./types.js";
import { config } from "../config.js";

export interface Verdict { section: Section; score: number; locationUnclear: boolean }

const PART_TIME = /\bpart[\s-]?time\b|\bfractional\b|\bmedio tiempo\b|\bmeio per[ií]odo\b|\btemps partiel\b/i;
const CONTRACT = /\bcontract(or)?\b|\bfreelance(r)?\b/i;
const HOURS = /(\d{1,2})(?:\s*(?:-|–|—|to)\s*(\d{1,2}))?\s*\+?\s*(?:hours?|hrs?|h)\s*(?:per|a|\/|each)?\s*-?\s*(?:week|wk|weekly)\b/gi;

function hasShortWeek(text: string): boolean {
  const weeks = [...text.matchAll(HOURS)].map((m) => Number(m[2] ?? m[1]));
  // Une mention de 40 h l'emporte : « 40 h/semaine, 4 h/semaine de réunions ».
  return weeks.some((h) => h >= 5 && h <= 30) && !weeks.some((h) => h >= 35);
}

function sectionOf(job: Job): Section | null {
  const label = `${job.title} ${job.employmentType} ${job.tags.join(" ")}`;
  if (PART_TIME.test(label) || hasShortWeek(`${job.title}. ${job.description}`)) return "part-time";
  if (CONTRACT.test(label)) return "contract";
  // Sans type annoncé, on se fie au texte. Un temps plein déclaré reste exclu.
  if (!job.employmentType && PART_TIME.test(job.description)) return "part-time";
  return null;
}

/** null si l'offre ne convient pas. */
export function evaluate(job: Job, now = new Date()): Verdict | null {
  if (job.publishedAt && now.getTime() - job.publishedAt.getTime() > config.maxAgeDays * 86_400_000) return null;

  const all = `${job.title} ${job.tags.join(" ")} ${job.description}`;
  if (!config.roleInTitle.test(job.title) || config.excludedTitle.test(job.title)) return null;
  if (!config.stack.test(all)) return null;

  const section = sectionOf(job);
  if (!section) return null;

  const place = `${job.location} ${job.title}`;
  const explicit = config.homeRegion.test(place);
  const open = explicit || config.worldwide.test(place);
  if (job.location && !open) return null;
  if (!explicit && config.restricted.test(`${place} ${job.description}`)) return null;

  let score = explicit ? 2 : 0;
  for (const [re, points] of config.weights) if (re.test(all)) score += points;
  return { section, score, locationUnclear: !open };
}
