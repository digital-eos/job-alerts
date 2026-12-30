import { formatSalary, stripHtml } from "../core/text.js";
import { jsonSource, toDate } from "./helpers.js";

// Doc : https://himalayas.app/docs/remote-jobs-api
// Conditions : créditer Himalayas et utiliser applicationLink tel quel.
const QUERIES = ["full stack", "typescript", "next.js", "node", "shopify", "react", "frontend", "ecommerce"];

export const himalayas = jsonSource<any>({
  id: "himalayas",
  name: "Himalayas",
  urls: () => QUERIES.map((q) => "https://himalayas.app/jobs/api/search?" + new URLSearchParams({
    q, country: "AR", employment_type: "Part Time,Contractor", sort: "recent",
  })),
  maxPages: 4, // 20 offres par page
  items: (body) => body.jobs,
  map: (j) => {
    const places: string[] = (j.locationRestrictions ?? []).map((p: any) => (typeof p === "string" ? p : p?.name ?? ""));
    // La recherche porte déjà sur l'Argentine. Sans restriction, l'offre est mondiale.
    const argentina = places.some((p) => /^(argentina|ar)$/i.test(p));
    return {
      id: String(j.guid ?? j.applicationLink),
      title: j.title, company: j.companyName ?? "", url: j.applicationLink,
      description: stripHtml(j.description || j.excerpt || ""),
      location: !places.length ? "Worldwide" : argentina && places.length > 4 ? `Argentina + ${places.length - 1} pays` : places.join(", "),
      employmentType: j.employmentType ?? "",
      tags: (j.categories ?? []).map(String),
      salary: formatSalary(j.minSalary, j.maxSalary, j.currency ?? "USD", j.salaryPeriod ?? ""),
      publishedAt: toDate(j.pubDate),
    };
  },
});
