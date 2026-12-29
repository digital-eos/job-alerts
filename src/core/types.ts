/** Format unique : chaque source convertit ses offres vers ce type. */
export interface Job {
  /** Identifiant stable dans la source. */
  id: string;
  title: string;
  company: string;
  url: string;
  /** Texte brut, sans HTML. */
  description: string;
  /** Lieu annoncé. Chaîne vide si la source ne le donne pas. */
  location: string;
  /** Type de contrat annoncé. Chaîne vide si inconnu. */
  employmentType: string;
  tags: string[];
  salary?: string;
  publishedAt?: Date;
}

export interface SourceContext {
  /** Annulé quand la source dépasse son délai. */
  signal: AbortSignal;
  env: Record<string, string | undefined>;
}

export interface JobSource {
  /** Unique, minuscules, stable : sert de clé dans l'historique. */
  id: string;
  /** Nom affiché dans l'email. */
  name: string;
  /** Variables requises (clés d'API). Absentes : source ignorée, sans erreur. */
  requiredEnv?: string[];
  /** Délai maximal, 45 s par défaut. */
  timeoutMs?: number;
  fetchJobs(ctx: SourceContext): Promise<Job[]>;
}

export type Section = "part-time" | "contract";

export interface Match extends Job {
  sourceId: string;
  sourceName: string;
  section: Section;
  score: number;
  locationUnclear: boolean;
}

export interface SourceReport {
  id: string;
  name: string;
  status: "ok" | "failed" | "skipped";
  count: number;
  detail?: string;
}
