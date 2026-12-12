import { createInterface } from "node:readline";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { operate, operations } from "./operations.mjs";

const descriptions = {
  "log.reconstruct": "Recount selected step numbers from a finished drift.station/1 log. Keep own instruments off unless requested.",
  "scenario.branch": "Plan a cargo or rescue alternative for an authored drift.drill/1. Return a proposal only.",
  "station.preview": "Compare a proposed course, clamp and power to an unchanged drill and report stale input.",
};
const properties = {
  log:{ type:"object" }, steps:{ type:"array", items:{ type:"integer" }, minItems:1, maxItems:512 },
  instruments:{ type:"boolean", default:false }, drill:{ type:"object" },
  goal:{ type:"string", enum:["cargo","rescue"] }, proposal:{ type:"object" },
};
const tools = [...operations].map(([name, [, keys]]) => ({
  name, description:descriptions[name], annotations:{readOnlyHint:true, openWorldHint:false},
  inputSchema:{ type:"object", properties:Object.fromEntries(keys.map(k=>[k,properties[k]])),
    required:keys.filter(k=>k!=="instruments"), additionalProperties:false },
}));

function rpc(line) {
  let req;
  try { req = JSON.parse(line); }
  catch { return {jsonrpc:"2.0",id:null,error:{code:-32700,message:"Invalid JSON"}}; }
  const message = {jsonrpc:"2.0", id:req?.id ?? null};
  if (req?.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return {...message,error:{code:-32600,message:"Invalid request"}};
  }
  if (req.id === undefined) return;
  switch (req.method) {
    case "initialize":
      return {...message,result:{ protocolVersion:"2025-06-18", capabilities:{ tools:{} },
        serverInfo:{ name:"drift-station",version:"1.0.0" } }};
    case "ping": return {...message,result:{}};
    case "tools/list": return {...message,result:{tools}};
    case "tools/call": {
      try {
        const result = operate(req.params?.name,req.params?.arguments);
        return {...message,result:{content:[{type:"text",text:JSON.stringify(result)}]}};
      } catch (e) {
        return {...message,result:{isError:true,content:[{type:"text",text:e.message}]}};
      }
    }
    default: return {...message,error:{code:-32601,message:"Unknown method"}};
  }
}
const max = 256 * 1024;
async function input(stream) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > max) throw new Error("Document exceeds 256 KiB");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
const mode = process.argv[2];
if (mode === "--mcp") {
  for await (const line of createInterface({ input:process.stdin, crlfDelay:Infinity })) {
    const reply = rpc(Buffer.byteLength(line) > max ? "" : line);
    if (reply) console.log(JSON.stringify(reply));
  }
} else if (mode === "--serve") {
  const files = new Map([["/",["index.html","text/html"]],["/panel.mjs",["panel.mjs","text/javascript"]],
    ["/operations.mjs",["operations.mjs","text/javascript"]],["/relay.json",["relay.json","application/json"]]]);
  const server = createServer(async (req,res) => {
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Security-Policy","default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'");
    const host = "127.0.0.1:" + server.address().port;
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== "http://" + host)) {
      res.writeHead(403).end();
      return;
    }
    try {
      if (req.method === "GET" && files.has(req.url)) {
        const [file,type] = files.get(req.url);
        res.setHeader("Content-Type",type+"; charset=utf-8");
        res.end(await readFile(new URL(file,import.meta.url)));
      } else if (req.method === "POST" && req.url === "/operate" &&
          req.headers["content-type"] === "application/json") {
        const {name,args} = await input(req);
        res.setHeader("Content-Type","application/json");
        res.end(JSON.stringify(operate(name,args)));
      } else res.writeHead(404).end();
    } catch {
      res.writeHead(400).end("Check operation, station fields and revision.");
    }
  });
  server.listen(Number(process.env.PORT ?? 3141),"127.0.0.1",() =>
    console.log("Station desk at http://127.0.0.1:"+server.address().port));
} else {
  try { console.log(JSON.stringify(operate(mode,await input(process.stdin)),null,2)); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
