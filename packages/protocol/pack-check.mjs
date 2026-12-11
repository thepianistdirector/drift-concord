import { readFileSync } from "node:fs";
import { validateExpeditionManifest } from "./dist/index.js";

function check(file) {
  if (!file) {
    console.error("Usage: npm run pack:check -- <file>");
    return 2;
  }
  let input;
  try {
    input = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    console.error(`Cannot read ${file} as JSON. Check the path and file contents.`);
    return 2;
  }
  const result = validateExpeditionManifest(input);
  if (!result.ok) {
    for (const { path, message } of result.errors) {
      console.error(`${path}: ${message.replace(/[\r\n]+/g, " ")}`);
    }
    return 1;
  }
  console.log(`Valid expedition: ${result.manifest.id}`);
  return 0;
}

process.exitCode = check(process.argv[2]);
