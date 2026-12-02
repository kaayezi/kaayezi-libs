/**
 * Les cas de conformite/cas/*.json, rejoués à travers le serveur des
 * sources. KAAYEZI_CONFORMITE désigne un autre dossier de conformité.
 */

import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { start } from "./client.mjs";
import { replayConformance } from "./conformite.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const folder = process.env.KAAYEZI_CONFORMITE ?? join(here, "../../conformite");

replayConformance(folder, (exportArgs) =>
  start(process.execPath, ["--import", join(here, "resoudre.mjs"), join(here, "../bin/kaayezi-mcp.js"), ...exportArgs]));
