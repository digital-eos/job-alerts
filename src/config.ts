/** Tout ce que tu voudras ajuster est ici. */
export const config = {
  maxAgeDays: 21,
  /** Par section et par email. Le surplus part dans l'email suivant. */
  maxPerSection: 25,
  sourceConcurrency: 6,
  seenTtlDays: 120,
  timeZone: "America/Argentina/Buenos_Aires",

  /** Le titre doit désigner un poste de développement. */
  roleInTitle: /\b(developers?|engineers?|programmer|desarrolladora?|programadora?|ingenier[oa](?:\/a|\(a\))?\s+de\s+software|desenvolvedor|d[ée]veloppeur|full[\s-]?stack|front[\s-]?end|back[\s-]?end|shopify|next\.?js|node\.?js|react)\b/i,
  excludedTitle: /\b(sales|civil|mechanical|electrical|hardware|network|support|recruiter|evaluator|customer success)\b/i,
  /** Au moins une de ces technologies, n'importe où dans l'offre. */
  stack: /\b(full[\s-]?stack|next\.?js|typescript|node(\.?js)?|react|shopify)\b/i,
  /** Écarte l'offre dès qu'une de ces technologies est citée, même dans la description. « JavaScript » n'est pas « Java ». */
  excludedTech: /\b(word\s?press|java(?!\s?script))\b/i,

  homeRegion: /\b(argentina|latam|latin america|south america|sudam[ée]rica|latinoam[ée]rica|americas)\b/i,
  worldwide: /\b(worldwide|anywhere|global(ly)?)\b/i,
  /** Écarte l'offre, sauf si l'Argentine ou LATAM est citée comme lieu. Sensible à la casse : « US » n'est pas « us ». */
  restricted: /\b(US|USA|U\.S\.|UK|EU|[Uu]nited [Ss]tates|[Ee]urope|[Cc]anada)[\s-]+([Oo]nly|ONLY)\b|\b(US|U\.S\.) ([Cc]itizens?|[Cc]itizenship|[Pp]ersons?)\b|\b([Aa]uthorized|[Ee]ligible) to work in the (US|U\.S\.|[Uu]nited [Ss]tates|UK)|\b[Mm]ust (be (based|located)|reside|live) in the (US|U\.S\.|[Uu]nited [Ss]tates|UK|EU)/,

  weights: [
    [/\bshopify\b/i, 5],
    [/\b(wms|warehouse|logistics|fulfil?lment|supply chain)\b/i, 4],
    [/\be-?commerce\b/i, 3],
    [/\b(integrations?|webhooks?)\b/i, 2],
    [/\bnext\.?js\b/i, 2],
    [/\b(french|fran[çc]ais)\b/i, 2],
    [/\btypescript\b/i, 1],
    [/\b(prisma|postgres(ql)?)\b/i, 1],
  ] as [RegExp, number][],
};
