import type { JobSource } from "../core/types.js";
import { himalayas } from "./himalayas.js";
import { remoteok } from "./remoteok.js";
import { weworkremotely } from "./weworkremotely.js";

/** Le registre. Ajouter une API = un fichier dans ce dossier + une ligne ici. */
export const sources: JobSource[] = [himalayas, weworkremotely, remoteok];
