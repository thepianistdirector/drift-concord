import { readFileSync } from "node:fs";
import { validateExpeditionManifest } from "./dist/index.js";

// Treat imported identifiers and paths as text on a single terminal line.
const plain = text => text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ");

function check(file) {
  if (!file) {
    console.error("Usage: npm run pack:check -- <file>");
    return 2;
  }
  let input;
  try {
    input = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    console.error(`Cannot read ${plain(file)} as JSON. Check the path and file contents.`);
    return 2;
  }
  const result = validateExpeditionManifest(input);
  if (!result.ok) {
    for (const { path, message } of result.errors) {
      console.error(plain(`${path}: ${message}`));
    }
    return 1;
  }
  console.log(`Valid expedition: ${plain(result.manifest.id)}`);
  return 0;
}

process.exitCode = check(process.argv[2]);
