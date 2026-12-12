import { sector } from "./ledger.mjs";

async function read() {
  let text = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    text += chunk;
    if (text.length > 131072) throw new Error("Relay record too large");
  }
  return JSON.parse(text);
}

const [filename, action, to, ...extra] = process.argv.slice(2);
if (!filename || filename === ":memory:" || extra.length ||
  !["status", "launch", "depart", "receive", "confirm"].includes(action) ||
  (action === "depart") !== (to !== undefined)) {
  console.error("Usage: node examples/sector/tool.mjs FILE {status|launch|depart TARGET|receive|confirm}");
  process.exitCode = 1;
} else {
  try {
    const store = sector(filename);
    const result = action === "receive" || action === "confirm" ? store[action](await read())
      : action === "depart" ? store.depart(to) : store[action]();
    console.log(JSON.stringify(result));
  } catch (err) {
    console.error(err instanceof SyntaxError ? "Invalid relay JSON" : err.message);
    process.exitCode = 1;
  }
}
