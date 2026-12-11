# kaayezi-mcp

[Français](#français) · [English](#english)

## Français

Le serveur MCP de Kaayezi. Les assistants et les agents d'IA y consultent
le référentiel publié des numéros de téléphone **au lieu de répondre de
mémoire** : une saisie, et la réponse du moteur avec la confiance de la
plage (`confidence`), d'où vient l'opérateur (`basis`) et la version du
référentiel qui a répondu (`referential_version`).

Gratuit, sans clé, sans compte, **sans appel réseau** : le serveur tourne
sur le poste, sur stdio, et sert les versions embarquées dans
[`kaayezi-phone`](https://github.com/kaayezi/kaayezi-libs/tree/main/js), sa seule dépendance, à la même
version. Node 18 ou plus.

> **Préversion 0.1.0.** Le serveur sert un seul pays, le Cameroun, dans
> la version `CM 2026.11.0` du référentiel, datée du 2026-11-24 : **la
> graine** (`origin: "seed"`), compilée depuis le plan de numérotation du
> régulateur, des bases publiques et deux observations de terrain, **avant
> toute vérification de terrain**. Sur ses 108 préfixes, aucun n'est
> `assigned` : 63 sont `regulator_only` (le plan du régulateur seul,
> plausible mais non confirmé), 32 `contested`, 11 `unassigned`, 2
> `observed`. Lisez `range.confidence` avant de vous fier à `operator`, et
> ne routez pas d'argent sur ce seul résultat. La forme de la réponse peut
> encore changer avant la 1.0 ; chaque version du référentiel que Kaayezi
> publiera arrivera par une nouvelle version du paquet.

```bash
npx -y kaayezi-mcp
```

### Les outils

| Outil | Ce qu'il fait | Ses limites |
|---|---|---|
| `lookup_number` | Valide, normalise et classe de 1 à 100 numéros (un pays par appel) : type, E.164, opérateur et rail Mobile Money déduits de la plage, confiance et sortes de preuves, version du référentiel | Hors ligne : ne dit ni si la ligne existe, ni si elle est active, ni si elle est portée (`ported` vaut toujours `null`, « on ne sait pas ») |
| `list_countries` | Les pays chargés, leur version, leur date de publication, l'empreinte SHA-256 de l'export | Une liste vide veut dire : aucun pays publié dans cette version |
| `explain_result` | Le sens de chaque code et de chaque champ d'une réponse, en anglais et en français | N'explique que des codes ; ne cherche rien |

Les noms, les codes et les descriptions des outils sont en anglais, stables.
Chaque réponse porte sa `source` (Kaayezi, version et date de chaque
référentiel chargé, licence des données, `network_check: false`) et des
`notices` à codes stables : `NO_REFERENTIAL_LOADED` quand rien n'est
chargé, `COUNTRY_NOT_LOADED` quand un pays manque, `PREVIEW_DATA` pour une
graine servie en préversion, `TEST_DATA` pour les pays fictifs. Le serveur sert aussi sa doc pour les agents, en ressource
(`kaayezi://mcp/llms.txt`). Toute la référence : [`llms.txt`](https://github.com/kaayezi/kaayezi-libs/blob/main/mcp/llms.txt).

**En préversion, le serveur le dit** : tant qu'il sert la graine
(`origin: "seed"`), chaque réponse porte l'avis `PREVIEW_DATA`, pour que
l'assistant prévienne l'utilisateur au lieu de présenter l'opérateur comme
confirmé. Un pays absent reste `COUNTRY_UNKNOWN` (`COUNTRY_NOT_LOADED`).

### Configurer un client MCP

Partout la même commande : `npx` avec les arguments `-y` et
`kaayezi-mcp`, sans variable d'environnement. Relevé le 2026-12-02 dans la
documentation de chaque client.

**Claude Code** ([doc](https://code.claude.com/docs/en/mcp)) :

```bash
claude mcp add --transport stdio kaayezi -- npx -y kaayezi-mcp
```

`--scope project` l'écrit dans le `.mcp.json` du projet, à partager ;
`--scope user` pour tous les projets.

**Claude Desktop** ([doc](https://modelcontextprotocol.io/docs/develop/connect-local-servers)) :
Réglages, onglet Développeur, « Edit Config », puis dans
`claude_desktop_config.json` (macOS :
`~/Library/Application Support/Claude/`, Windows : `%APPDATA%\Claude\`,
Linux : `~/.config/Claude/`) :

```json
{
  "mcpServers": {
    "kaayezi": { "command": "npx", "args": ["-y", "kaayezi-mcp"] }
  }
}
```

Quitter complètement l'application et la relancer.

**VS Code, GitHub Copilot** ([doc](https://code.visualstudio.com/docs/copilot/customization/mcp-servers)) :
un `.mcp.json` à la racine de l'espace de travail.

```json
{
  "mcpServers": {
    "kaayezi": { "type": "stdio", "command": "npx", "args": ["-y", "kaayezi-mcp"] }
  }
}
```

L'ancien `.vscode/mcp.json` (clé `servers`) est déclaré obsolète par cette
même page.

**Les autres clients** (Cursor, etc.) : la même paire `command` et `args`
dans le fichier que leur documentation indique. Non vérifié ici : la
documentation de Cursor redirigeait hors de son domaine le 2026-12-02.

**Une version précise** (`kaayezi-mcp@0.1.0`) fige aussi le référentiel :
`list_countries` dit sa date. Sans version, `npx` prend la dernière.

### Le protocole

stdio, un message JSON-RPC 2.0 par ligne, écrit à la main (aucun SDK,
aucune dépendance tierce). Les deux époques de la spécification MCP, lue le
2026-12-02 sur [modelcontextprotocol.io](https://modelcontextprotocol.io/specification/2026-07-28) :

- **2026-07-28**, la révision courante, sans état : chaque requête porte
  sa version et les capacités du client dans `_meta` ; `server/discover`
  décrit le serveur.
- **2025-11-25** et les précédentes (jusqu'à 2024-11-05) : la poignée de
  main `initialize`, encore celle de la plupart des clients.

Le serveur choisit selon la façon dont le client ouvre, comme la
révision 2026-07-28 le prévoit pour un serveur des deux époques.

### Les numéros ne font que passer

Aucun fichier, aucun journal, aucune télémétrie, aucun appel réseau ; rien
sur la sortie d'erreur pendant le service. Un message d'erreur nomme le
champ fautif, jamais la valeur reçue. Des tests le vérifient.

### Un mode en ligne, prévu, pas écrit

Pour des données plus fraîches que le paquet installé, sans attendre sa
nouvelle version : lire l'export courant de chaque pays sur l'API publique
de Kaayezi (`GET /v1/countries`, puis `GET /v1/countries/{iso2}/ranges`,
données ouvertes, sans clé), le revalider par son `ETag` (l'empreinte
SHA-256 de l'export) avec `If-None-Match`, le garder en mémoire seulement,
et chercher toujours en local : le numéro ne partirait jamais. Il attend
que l'API soit en ligne ; d'ici là, `--exports <chemin>` sert des exports
publiés déjà téléchargés (format 1, un fichier ou un dossier).

### Développer

```bash
node --import ./test/resoudre.mjs --test test/*.test.mjs   # Node 22.18 ou plus
```

`test/resoudre.mjs` fait pointer `kaayezi-phone` vers les sources voisines
(`../js/src`) : rien à installer. Les cas de `../conformite` sont rejoués à
travers un vrai processus stdio, dans les deux époques. La CI essaie aussi
le paquet installé avec `kaayezi-phone`, sur Node 18 à 24.

### Licences

Code sous licence MIT. Données sous CC BY 4.0 : citez « Kaayezi » et la
version du référentiel. Une donnée fausse se signale à Kaayezi ; elle ne se
corrige pas dans le paquet.

## English

The Kaayezi MCP server. AI assistants and agents look phone numbers up in
the published referential **instead of answering from memory**: an input,
and the engine's answer with the range confidence (`confidence`), where the
operator comes from (`basis`) and the referential version that answered
(`referential_version`).

Free, no key, no account, **no network call**: the server runs locally, on
stdio, and serves the versions embedded in
[`kaayezi-phone`](https://github.com/kaayezi/kaayezi-libs/tree/main/js), its only dependency, at the same
version. Node 18+.

> **Preview 0.1.0.** The server serves a single country, Cameroon, in
> referential version `CM 2026.11.0`, dated 2026-11-24: **the seed**
> (`origin: "seed"`), compiled from the regulator's numbering plan, public
> databases and two field observations, **before any field verification**.
> Of its 108 prefixes, none is `assigned`: 63 are `regulator_only` (the
> regulator's plan only: plausible, not confirmed), 32 `contested`, 11
> `unassigned`, 2 `observed`. Read `range.confidence` before trusting
> `operator`, and do not route money on this result alone. The answer shape
> may still change before 1.0; every referential version Kaayezi publishes
> will arrive in a new release of the package.

```bash
npx -y kaayezi-mcp
```

### Tools

| Tool | What it does | Its limits |
|---|---|---|
| `lookup_number` | Validates, normalizes and classifies 1 to 100 numbers (one country per call): type, E.164, operator and Mobile Money rail deduced from the range, confidence and evidence kinds, referential version | Offline: it cannot tell whether the line exists, is active or was ported (`ported` is always `null`, "unknown") |
| `list_countries` | The loaded countries, their version, publication date and the SHA-256 of the export | An empty list means no country is published in this release |
| `explain_result` | The meaning of every code and field of an answer, in English and French | Explains codes only; looks nothing up |

Every answer carries its `source` (Kaayezi, version and date of each loaded
referential, data license, `network_check: false`) and `notices` with
stable codes: `NO_REFERENTIAL_LOADED` when nothing is loaded,
`COUNTRY_NOT_LOADED` when a country is missing, `PREVIEW_DATA` for a seed
served as a preview, `TEST_DATA` for the fictitious countries. The server also serves its agent documentation as a
resource (`kaayezi://mcp/llms.txt`). Full reference: [`llms.txt`](https://github.com/kaayezi/kaayezi-libs/blob/main/mcp/llms.txt).

**In preview, the server says so**: while it serves the seed
(`origin: "seed"`), every answer carries the `PREVIEW_DATA` notice, so the
assistant warns the user instead of presenting the operator as confirmed.
A missing country stays `COUNTRY_UNKNOWN` (`COUNTRY_NOT_LOADED`).

### Configure an MCP client

The same command everywhere: `npx` with the arguments `-y` and
`kaayezi-mcp`, no environment variable. Checked on 2026-12-02 in each
client's documentation.

**Claude Code** ([docs](https://code.claude.com/docs/en/mcp)):

```bash
claude mcp add --transport stdio kaayezi -- npx -y kaayezi-mcp
```

`--scope project` writes it to the project's shared `.mcp.json`;
`--scope user` for every project.

**Claude Desktop** ([docs](https://modelcontextprotocol.io/docs/develop/connect-local-servers)):
Settings, Developer tab, "Edit Config", then in
`claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/`,
Windows: `%APPDATA%\Claude\`, Linux: `~/.config/Claude/`):

```json
{
  "mcpServers": {
    "kaayezi": { "command": "npx", "args": ["-y", "kaayezi-mcp"] }
  }
}
```

Quit the application completely and start it again.

**VS Code, GitHub Copilot** ([docs](https://code.visualstudio.com/docs/copilot/customization/mcp-servers)):
a `.mcp.json` at the workspace root.

```json
{
  "mcpServers": {
    "kaayezi": { "type": "stdio", "command": "npx", "args": ["-y", "kaayezi-mcp"] }
  }
}
```

The former `.vscode/mcp.json` (key `servers`) is marked deprecated by that
same page.

**Other clients** (Cursor, etc.): the same `command` and `args` pair, in
the file their documentation names. Not checked here: Cursor's
documentation redirected outside its domain on 2026-12-02.

**An exact version** (`kaayezi-mcp@0.1.0`) also freezes the referential:
`list_countries` gives its date. Without a version, `npx` takes the latest.

### Protocol

stdio, one JSON-RPC 2.0 message per line, written by hand (no SDK, no
third-party dependency). Both eras of the MCP specification, read on
2026-12-02 at [modelcontextprotocol.io](https://modelcontextprotocol.io/specification/2026-07-28):

- **2026-07-28**, the current, stateless revision: every request carries
  its version and the client capabilities in `_meta`; `server/discover`
  describes the server.
- **2025-11-25** and earlier (down to 2024-11-05): the `initialize`
  handshake, still the one most clients use.

The server picks the era from how the client opens, as revision 2026-07-28
specifies for a dual-era server.

### Numbers only pass through

No file, no log, no telemetry, no network call; nothing on stderr while
serving. An error message names the faulty field, never the value received.
Tests check it.

### An online mode, planned, not written

For data fresher than the installed package, without waiting for a new
release: read each country's current export from the Kaayezi public API
(`GET /v1/countries`, then `GET /v1/countries/{iso2}/ranges`, open data, no
key), revalidate it by its `ETag` (the export's SHA-256) with
`If-None-Match`, keep it in memory only, and still look up locally: the
number would never leave. It waits for the API to be online; until then,
`--exports <path>` serves already downloaded published exports (format 1, a
file or a folder).

### Develop

```bash
node --import ./test/resoudre.mjs --test test/*.test.mjs   # Node 22.18+
```

`test/resoudre.mjs` points `kaayezi-phone` at the neighbouring sources
(`../js/src`): nothing to install. The cases of `../conformite` are replayed
through a real stdio process, in both eras. CI also tries the package
installed with `kaayezi-phone`, on Node 18 to 24.

### Licenses

Code under the MIT License. Data under CC BY 4.0: credit "Kaayezi" and the
referential version. Wrong data is reported to Kaayezi; it is not patched
in the package.
