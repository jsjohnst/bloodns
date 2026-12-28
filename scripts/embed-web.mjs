// Writes what `vite build` made into Blood source, because Blood cannot embed files. Building the server then
// needs no Node.js. Usage: node scripts/embed-web.mjs, from the root of the repository.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = "web/dist";
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(f => f.isFile())
  .map(f => join(f.parentPath, f.name).slice(root.length + 1))
  // The pages are not rendered on the server: see docs/development.md.
  .filter(f => f !== "server/ssr.js")
  .sort();

/** A raw string with enough `#` that nothing in the text can end it. */
function raw(text) {
  let marks = "#";
  while (text.includes(`"${marks}`)) marks += "#";
  return `r${marks}"${text}"${marks}`;
}

const entries = files.map(f => `    (${JSON.stringify(f)}, ${raw(readFileSync(join(root, f), "utf8").replaceAll("\r\n", "\n"))}),\n`);
writeFileSync("admin/web_files.blood", `/// The built pages of the admin interface, made from \`web/\` by \`scripts/build-web.sh\`. Do not edit.
namespace bloodns

/// Every file with its path under \`web/dist\`.
priv const WEB_FILES: [(str, str); ${files.length}] = [
${entries.join("")}]
`);
console.log(`admin/web_files.blood: ${files.length} files`);
