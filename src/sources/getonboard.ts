import { formatSalary, stripHtml } from "../core/text.js";
import { jsonSource, toDate } from "./helpers.js";

// Doc : https://www.getonbrd.com/api-docs. Garder le lien vers l'annonce d'origine.
const EXPAND = JSON.stringify(["company", "modality", "location_regions", "location_tenants", "tags"]);
const names = (relation: any): string[] => (relation?.data ?? []).map((x: any) => x.attributes?.name).filter(Boolean);

export const getonboard = jsonSource<any>({
  id: "getonboard",
  name: "Get on Board",
  urls: () => ["https://www.getonbrd.com/api/v0/categories/programming/jobs?" + new URLSearchParams({ per_page: "100", expand: EXPAND })],
  maxPages: 4,
  items: (body) => body.data,
  map: ({ id, links, attributes: a }) => a.remote ? { // le reste est sur site ou hybride
    id: String(id),
    title: a.title, company: a.company?.data?.attributes?.name ?? "", url: links?.public_url ?? "",
    description: stripHtml([a.projects, a.functions, a.description, a.desirable, a.benefits].filter(Boolean).join(" ")),
    // « remote_local » : à distance, mais depuis les régions ou pays cités.
    location: a.remote_modality === "fully_remote" ? "Worldwide" : [...names(a.location_regions), ...names(a.location_tenants)].join(", "),
    employmentType: a.modality?.data?.attributes?.name ?? "",
    tags: names(a.tags),
    salary: formatSalary(a.min_salary, a.max_salary, "USD", "mois"),
    publishedAt: toDate(a.published_at),
  } : null,
});
