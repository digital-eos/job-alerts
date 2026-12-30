import { config } from "../config.js";
import { escapeHtml as h, isEnglish } from "../core/text.js";
import type { Match, Section, SourceReport } from "../core/types.js";

export interface Digest { matches: Match[]; reports: SourceReport[]; now: Date }

const TITLES: Record<Section, string> = { "part-time": "Temps partiel", contract: "Contrats et freelance" };
const LANGUAGES = [
  { title: "Offres en anglais (USA et international)", english: true },
  { title: "Offres dans d'autres langues", english: false },
];
const day = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: config.timeZone });

export function render({ matches, reports, now }: Digest) {
  const n = matches.length;
  const failed = reports.filter((r) => r.status === "failed");
  const subject = n
    ? `${n} nouvelle${n > 1 ? "s" : ""} offre${n > 1 ? "s" : ""} dev · ${day(now)}`
    : failed.length ? `Alertes emploi : source en panne · ${day(now)}` : `Alertes emploi : rien de nouveau · ${day(now)}`;

  const facts = (m: Match) => [
    m.company, m.location || "lieu non précisé", m.employmentType, m.salary,
    m.publishedAt && `publiée le ${day(m.publishedAt)}`, `via ${m.sourceName}`,
    m.locationUnclear && "⚠ vérifie que l'Argentine est acceptée",
  ].filter((x): x is string => !!x);
  const statuses = reports.map((r) =>
    `${r.name} : ${r.status === "ok" ? `${r.count} offres lues` : r.status === "failed" ? `⚠ panne (${r.detail})` : `ignorée (${r.detail})`}`);

  let html = "", text = "";
  for (const { title, english } of LANGUAGES) {
    const group = matches.filter((m) => isEnglish(`${m.title} ${m.description}`) === english);
    if (!group.length) continue;
    html += `<h2 style="font-size:19px;margin:32px 0 0">${h(title)} (${group.length})</h2>`;
    text += `\n=== ${title.toUpperCase()} (${group.length}) ===\n`;
    for (const section of Object.keys(TITLES) as Section[]) {
      const list = group.filter((m) => m.section === section);
      if (!list.length) continue;
      html += `<h3 style="font-size:15px;margin:20px 0 8px">${TITLES[section]} (${list.length})</h3>`;
      text += `\n${TITLES[section].toUpperCase()} (${list.length})\n`;
      for (const m of list) {
        html += `<div style="padding:12px 0;border-top:1px solid #ddd"><a href="${h(m.url)}" style="font-size:15px;font-weight:600">${h(m.title)}</a><div style="font-size:13px;color:#555;margin-top:4px">${facts(m).map(h).join(" · ")}</div></div>`;
        text += `\n- ${m.title}\n  ${facts(m).join(" · ")}\n  ${m.url}\n`;
      }
    }
  }
  if (!n) { html += "<p>Aucune nouvelle offre ne correspond à tes critères.</p>"; text += "Aucune nouvelle offre ne correspond à tes critères.\n"; }
  html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;line-height:1.4">${html}<p style="font-size:12px;color:#666;margin-top:28px;border-top:1px solid #ddd;padding-top:12px">${statuses.map(h).join("<br>")}</p></div>`;
  return { subject, html, text: `${text}\n--\n${statuses.join("\n")}\n` };
}
