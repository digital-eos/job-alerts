import { formatSalary, stripHtml } from "../core/text.js";
import { jsonSource, toDate } from "./helpers.js";

// Conditions : citer Remote OK et garder le lien direct vers l'annonce.
export const remoteok = jsonSource<any>({
  id: "remoteok",
  name: "Remote OK",
  urls: () => ["https://remoteok.com/api"],
  items: (body) => body,
  map: (j) => j.id && j.position ? { // le premier élément ne contient que les mentions légales
    id: String(j.id),
    title: stripHtml(j.position), company: stripHtml(j.company ?? ""), url: j.url,
    description: stripHtml(j.description ?? ""),
    location: stripHtml(j.location ?? ""),
    employmentType: "", // non fourni : le filtre se fie au texte
    tags: j.tags ?? [],
    salary: formatSalary(j.salary_min, j.salary_max),
    publishedAt: toDate(j.date),
  } : null,
});
