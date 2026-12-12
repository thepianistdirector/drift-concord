// Offline contract tests for the inline reader. No network, reviews or status writes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const policy = JSON.parse(read(".github/review-models.json"));
const script = read(".github/workflows/review-bound.yml").split(/^ +script: \|\n/m)[1];
const current = "gpt-6.3-astra", previous = "gpt-6.2-astra";
const opus = "claude-opus-5-5", neon = "gemini-4-neon";

async function evaluate(author, reviewers, models = policy) {
  const pr = {state:"open", head:{sha:"test-head"}, base:{sha:"test-base"}, body:"Built-by: " + author};
  const context = {repo:{owner:"fixture",repo:"fixture"}, eventName:"pull_request_target",
    payload:{pull_request:{number:1}}};
  const statuses = [];
  const github = {
    rest:{
      pulls:{get:async () => ({data:pr})},
      repos:{
        async getContent({ref,path}) {
          assert.equal(ref,pr.base.sha);
          assert.equal(path,".github/review-models.json");
          return {data:{content:Buffer.from(JSON.stringify(models)).toString("base64")}};
        },
        async createCommitStatus(status) { statuses.push(status); },
      },
      issues:{},
    },
    async paginate() {
      return reviewers.map(item => {
        const record = {round:1, head_sha:pr.head.sha, author_model:author, verdict:"APPROVE",
          ...(typeof item === "string" ? {reviewer_model:item} : item)};
        return {user:{login:"fixture"}, body:"<!-- review-bound v1 -->\n```json\n"+JSON.stringify(record)+"\n```"};
      });
    },
  };
  await runInNewContext("(async () => {\n" + script + "\n})()", {
    github, context, Buffer, core:{info(){}, warning(){}},
  });
  assert.equal(statuses.length,1);
  assert.equal(statuses[0].sha,pr.head.sha);
  return statuses[0].state;
}

test("current work requires exact Astra attribution and two other families", async () => {
  assert.equal(policy[current],"openai");
  assert.equal(await evaluate(current,[opus,neon]),"success");
  assert.equal(await evaluate(current,[current,neon]),"failure");
  assert.equal(await evaluate(current,[neon,"gemini-4-neon-high"]),"failure");
  assert.equal(await evaluate(opus,[current,neon]),"success");
  for (const id of [previous,"gpt","gpt-6.3","gpt-6.3-astra-high"]) {
    assert.equal(await evaluate(id,[opus,neon]),"failure");
    assert.equal(await evaluate(opus,[id,neon]),"failure");
  }
});

test("a stale SHA or a different author cannot supply the second family", async () => {
  for (const bad of [{head_sha:"old-head"},{author_model:previous}]) {
    assert.equal(await evaluate(current,[opus,{reviewer_model:neon,...bad}]),"failure");
  }
});

test("a historical base reads its own mapping without relabeling evidence", async () => {
  const historical = {...policy, [previous]:"openai"};
  delete historical[current];
  assert.equal(await evaluate(previous,[opus,neon],historical),"success");
  assert.equal(await evaluate(current,[opus,neon],historical),"failure");
  assert.equal(await evaluate(previous,[opus,neon]),"failure");
});

test("both author and reviewer identities require explicit model entries", async () => {
  assert.equal(await evaluate("constructor",[opus,neon]),"failure");
  assert.equal(await evaluate(opus,["toString","valueOf"]),"failure");
  assert.equal(await evaluate(opus,[current,neon],{...policy,[neon]:"Google"}),"failure");
});
