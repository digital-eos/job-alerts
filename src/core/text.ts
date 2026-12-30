const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  hellip: "…", bull: "•", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e: string) => {
    if (e[0] !== "#") return NAMED[e.toLowerCase()] ?? all;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

export function stripHtml(html: string): string {
  return decodeEntities(
    html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " "),
  ).replace(/\s+/g, " ").trim();
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const ENGLISH = /(?<!\p{L})(the|and|of|with|you|your|our|we|for|is|are|will|this|to|developer|engineer)(?!\p{L})/giu;
/** Mots courants en espagnol, portugais, français et allemand. */
const OTHER = /(?<!\p{L})(de|la|el|los|las|del|que|en|con|para|una?|y|e|o|os|do|da|dos|das|com|uma?|n[ãa]o|voc[êe]|le|les|des|et|du|pour|avec|vous|nous|und|der|das|mit|wir|f[üu]r|desarrollador[ae]?s?|programador[ae]?s?|ingenier[oa]s?|desenvolvedor[ae]?s?|d[ée]veloppeu(?:r|se)s?|entwickler(?:in)?)(?!\p{L})/giu;

/** Compare les mots courants. En cas de doute, anglais. */
export function isEnglish(text: string): boolean {
  return (text.match(ENGLISH)?.length ?? 0) >= (text.match(OTHER)?.length ?? 0);
}

export function slug(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function isHttpUrl(s: string): boolean {
  return /^https?:$/.test(URL.parse(s)?.protocol ?? "");
}

export function formatSalary(min?: unknown, max?: unknown, currency = "USD", period = ""): string | undefined {
  const values = [min, max].map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (!values.length) return undefined;
  const range = [...new Set(values)].map((n) => n.toLocaleString("fr-FR")).join(" – ");
  return `${range} ${currency}${period ? ` / ${period}` : ""}`;
}
