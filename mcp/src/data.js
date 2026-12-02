/**
 * Les données que sert le serveur : le moteur de @kaayezi/phone et, pays par
 * pays, d'où vient la version chargée (libellé, date de publication,
 * empreinte, origine). Le moteur n'est pas recodé ici : seules les
 * métadonnées des exports se lisent.
 *
 * Par défaut : les versions embarquées dans @kaayezi/phone. Avec des
 * fichiers d'export (format 1), ces fichiers seulement, rien d'embarqué.
 */

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { Referential, embedded, embeddedVersions } from "@kaayezi/phone";

/**
 * @typedef {{ country: string, version: string, published_at: string | null, sha256: string, origin: string | null }} Loaded
 * @typedef {{ engine: { lookup(number: string, country?: string | null): object, countries(): string[] }, loaded: Loaded[], embedded: boolean }} Data
 */

/** Les versions embarquées dans le paquet installé. */
export function embeddedData() {
  // @kaayezi/phone n'embarque que des versions publiées (outils/embarquer.py) : leur origine est la publication.
  const loaded = embeddedVersions().map(({ country, version, sha256, published_at }) =>
    ({ country, version, published_at: published_at ?? null, sha256, origin: "publication" }));
  return { engine: embedded(), loaded: sortByCountry(loaded), embedded: true };
}

/**
 * Des exports publiés lus sur disque : un fichier, ou chaque *.json d'un
 * dossier. Un export invalide lève InvalidExportError et rien n'est chargé.
 *
 * @param {string[]} paths
 * @returns {Data}
 */
export function exportsData(paths) {
  const files = [];
  for (const path of paths) {
    if (statSync(path).isDirectory()) {
      for (const name of readdirSync(path).filter((n) => n.endsWith(".json")).sort()) files.push(join(path, name));
    } else {
      files.push(path);
    }
  }
  const texts = files.map((file) => readFileSync(file));
  const engine = new Referential(texts.map((bytes) => bytes.toString("utf8")));
  const loaded = texts.map((bytes) => {
    const d = JSON.parse(bytes.toString("utf8"));
    return {
      country: d.country,
      version: d.version,
      published_at: typeof d.published_at === "string" ? d.published_at : null,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      origin: typeof d.origin === "string" ? d.origin : null,
    };
  });
  return { engine, loaded: sortByCountry(loaded), embedded: false };
}

const sortByCountry = (list) => [...list].sort((a, b) => (a.country < b.country ? -1 : a.country > b.country ? 1 : 0));
