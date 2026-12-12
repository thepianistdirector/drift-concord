// Build the blank viewer. No recording is ever embedded in the executable.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
const read = name => readFileSync(new URL(name,import.meta.url),"utf8");
const page = read("theater.html").replace("/* frame module */", () => read("frame.mjs"));
if (process.argv[2] === "--serve") {
  createServer((req,res) => {
    if (req.method !== "GET" || req.url !== "/") return res.writeHead(404).end();
    res.writeHead(200,{"content-type":"text/html; charset=utf-8"}).end(page);
  }).listen(3142,"127.0.0.1", () => console.log("Replay Theater at http://127.0.0.1:3142"));
} else process.stdout.write(page);
