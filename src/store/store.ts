export interface Store {
  /** Parmi ces clés, celles déjà enregistrées. */
  existing(keys: string[]): Promise<Set<string>>;
  remember(keys: string[], ttlSeconds: number): Promise<void>;
  /** false si le verrou est déjà pris. */
  lock(key: string, ttlSeconds: number): Promise<boolean>;
  unlock(key: string): Promise<void>;
}

/** Pour les tests et l'essai local : rien n'est conservé. */
export class MemoryStore implements Store {
  readonly keys = new Set<string>();
  async existing(keys: string[]) { return new Set(keys.filter((k) => this.keys.has(k))); }
  async remember(keys: string[]) { keys.forEach((k) => this.keys.add(k)); }
  async lock(key: string) { return !this.keys.has(key) && !!this.keys.add(key); }
  async unlock(key: string) { this.keys.delete(key); }
}
