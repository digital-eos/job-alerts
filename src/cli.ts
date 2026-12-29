import { run } from "./core/run.js";
import { render } from "./mail/render.js";
import { sources } from "./sources/index.js";
import { MemoryStore } from "./store/store.js";

// Essai réel sans email ni historique : npm run dry
const now = new Date();
const result = await run({ sources, store: new MemoryStore(), send: async () => {}, env: process.env, now, dry: true });
const { subject, text } = render({ ...result, now });
console.log(`${subject}\n${text}`);
