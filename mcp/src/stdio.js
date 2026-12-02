/**
 * Le transport stdio de MCP : un message JSON-RPC par ligne, en UTF-8, sur
 * l'entrée et la sortie standard. La sortie ne porte que des messages MCP ;
 * le serveur s'arrête quand son entrée se ferme.
 *
 * Rien ne s'écrit ailleurs : ni fichier, ni journal, ni la sortie d'erreur
 * pendant le service.
 */

const MAX_LINE = 1024 * 1024;

/**
 * @param {{ handle(message: unknown, problem?: object): object | null }} server
 * @param {NodeJS.ReadableStream} input
 * @param {NodeJS.WritableStream} output
 */
export function serveStdio(server, input, output) {
  let buffer = "";
  let skipping = false; // Une ligne trop longue : on l'ignore jusqu'à sa fin.

  const send = (response) => {
    if (response !== null) output.write(`${JSON.stringify(response)}\n`);
  };

  const line = (text) => {
    const trimmed = text.endsWith("\r") ? text.slice(0, -1) : text;
    if (trimmed.trim() === "") return;
    let message;
    try {
      message = JSON.parse(trimmed);
    } catch {
      send(server.handle(undefined, { parseError: true }));
      return;
    }
    send(server.handle(message));
  };

  input.setEncoding("utf8");
  input.on("data", (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf("\n")) !== -1) {
      const text = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      if (skipping) skipping = false;
      else line(text);
    }
    if (buffer.length > MAX_LINE) {
      if (!skipping) send(server.handle(undefined, { tooLarge: true }));
      skipping = true;
      buffer = "";
    }
  });
  input.on("end", () => {
    if (!skipping && buffer !== "") line(buffer);
    buffer = "";
  });
  // Le client est parti : plus personne à qui répondre.
  output.on("error", () => process.exit(0));
}
