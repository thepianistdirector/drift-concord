// A person runs this from a checkout that also has the crossing table.
import { readFileSync, statSync, existsSync } from "node:fs";
import { training } from "./operations.mjs";

const file = process.argv[2];
if (!file || statSync(file).size > 262144) throw Error("Choose a drill up to 256 KiB");
const readings = training(JSON.parse(readFileSync(file, "utf8")));
const table = new URL("../crossing/server.mjs", import.meta.url);
if (!existsSync(table)) throw Error("Prepare the temporary crossing checkout in examples/station/README.md");
const { createTable } = await import(table);
const server = createTable({readings});
server.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1",
  () => console.log("Rehearsal on port", server.address().port));
