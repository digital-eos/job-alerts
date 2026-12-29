import { stripHtml } from "../core/text.js";
import { rssSource, toDate } from "./helpers.js";

// Conditions : liens renvoyant vers We Work Remotely.
const FEEDS = ["full-stack", "front-end", "back-end"];

export const weworkremotely = rssSource({
  id: "weworkremotely",
  name: "We Work Remotely",
  urls: () => FEEDS.map((f) => `https://weworkremotely.com/categories/remote-${f}-programming-jobs.rss`),
  map: (i) => {
    const [, company = "", title = i.title ?? ""] = /^(.+?):\s+(.+)$/s.exec(i.title ?? "") ?? [];
    return {
      id: i.guid ?? i.link ?? "", title, company, url: i.guid ?? i.link ?? "",
      description: stripHtml(i.description ?? ""),
      location: i.region ?? "",
      employmentType: i.type ?? "",
      tags: (i.skills ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      publishedAt: toDate(i.pubDate),
    };
  },
});
