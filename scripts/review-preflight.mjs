#!/usr/bin/env node
// Run from a trusted checkout before allocating reviewers. This command only reads GitHub.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { modelsReady, declaration, high } from "./review-bound.cjs";

function requireProof(ok, message) {
  if (!ok) throw Error(message);
}

export async function preflight(read, full, number, author, reviewers) {
  requireProof(Number.isSafeInteger(number) && number > 0,"Expected a PR number.");
  const repo = await read("");
  const pr = await read("pulls/"+number);
  requireProof(repo.full_name === full && pr.base.repo.full_name === full && pr.base.ref === repo.default_branch &&
    pr.state === "open" && !pr.locked && !repo.archived,"Open PR on the default branch required.");
  const path = ".github/workflows/review-bound.yml";
  const workflow = await read("actions/workflows/review-bound.yml");
  requireProof(workflow?.state === "active" && workflow.path === path && Number.isSafeInteger(workflow.id),
    "Review consumer is inactive.");
  const tip = async () => (await read("branches/"+encodeURIComponent(repo.default_branch))).commit.sha;
  const target = await tip(), head = pr.head.sha;
  const valid = value=>typeof value === "string" && /^[0-9a-f]{40}$/.test(value);
  requireProof(pr.number === number && !pr.merged && valid(head) && valid(target),"Invalid revision.");
  const local = file=>readFileSync(new URL("../"+file,import.meta.url));
  for (const file of [path,".github/workflows/review-metadata.yml","scripts/review-bound.cjs",
    "scripts/review-preflight.mjs",".github/review-models.json",".github/grouped-reviews.json"]) {
    const remote = await read("contents/"+file+"?ref="+target);
    requireProof(local(file).equals(Buffer.from(remote.content,"base64")),
      "Consumer or policy differs from the trusted default branch.");
  }
  const models = JSON.parse(local(".github/review-models.json"));
  const declared = declaration(pr,models,repo.owner);
  function role(value, builder=false) {
    const [id,effort,...extra] = value.split("@");
    const person = builder && ["human","external"].includes(id);
    requireProof(!extra.length && (person ? effort === undefined : high(effort)) &&
      (!builder || (id === declared.model && (effort ?? null) === declared.effort)),
      "Model or effort does not match the plan.");
    return id;
  }
  requireProof(modelsReady(models,role(author,true),reviewers.map(id=>role(id))),
    "The trusted base does not support this model combination.");
  const base = (await read("compare/"+target+"..."+head)).merge_base_commit.sha;
  requireProof(valid(base),"Missing merge base.");
  const statuses = await read("commits/"+head+"/statuses?per_page=100");
  const latest = statuses.find(s=>s.context === "review-bound");
  const prefix = "https://github.com/"+full+"/actions/runs/";
  const id = latest?.target_url?.slice(prefix.length);
  requireProof(latest?.state === "failure" && latest.creator?.login === "github-actions[bot]" && latest.target_url?.startsWith(prefix) &&
    /^\d+$/.test(id) && latest.description === "v3 #"+number+" "+base+" "+declared.body.slice(0,20)+" waiting for independent approvals",
    "No live consumer receipt requesting reviews on this head and merge base.");
  const run = await read("actions/runs/"+id);
  requireProof(run.id === Number(id) && run.workflow_id === workflow.id && run.path === path &&
    run.status === "completed" && run.conclusion === "success" && run.head_sha === target &&
    ["issue_comment","workflow_run"].includes(run.event),"Consumer run failed or belongs to a different policy.");
  const actor = await read("user");
  requireProof(actor?.id && actor.id === repo.owner.id && repo.permissions?.push &&
    Array.isArray(await read("issues/"+number+"/comments?per_page=100")),"Owner receipt path unavailable.");
  const fresh = await read("pulls/"+number);
  requireProof(fresh.head.sha === head && fresh.base.ref === repo.default_branch && fresh.body === pr.body &&
    fresh.user.id === pr.user.id && await tip() === target && fresh.state === "open" && !fresh.locked,
    "PR changed during preflight.");
  return {head,base};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const full = "thepianistdirector/drift-concord";
  const [number,author,...reviewers] = process.argv.slice(2);
  const read = path => {
    const route = path === "user" ? "user" : "repos/"+full+(path ? "/"+path : "");
    try {
      return JSON.parse(execFileSync("gh",["api","--hostname","github.com","--method","GET",route],
        {encoding:"utf8",timeout:15000,stdio:["ignore","pipe","ignore"]}));
    } catch { throw Error("GitHub read failed. Review preflight is blocked."); }
  };
  try {
    const {head,base} = await preflight(read,full,Number(number),author,reviewers);
    console.log("Review path verified for head",head,"and merge base",base);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
