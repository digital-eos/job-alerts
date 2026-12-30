import { stripHtml } from "../core/text.js";
import { jsonSource, toDate } from "./helpers.js";

// Conditions : citer Remotive, garder son lien, 4 appels par jour au plus.
// L'API ignore le filtre par catégorie : le filtre sur le titre fait le tri.
export const remotive = jsonSource<any>({
  id: "remotive",
  name: "Remotive",
  urls: () => ["https://remotive.com/api/remote-jobs"],
  items: (body) => body.jobs,
  map: (j) => ({
    id: String(j.id),
    title: j.title, company: j.company_name ?? "", url: j.url,
    description: stripHtml(j.description ?? ""),
    location: j.candidate_required_location ?? "",
    employmentType: (j.job_type ?? "").replaceAll("_", " "),
    tags: j.tags ?? [],
    salary: j.salary || undefined,
    publishedAt: toDate(j.publication_date),
  }),
});
