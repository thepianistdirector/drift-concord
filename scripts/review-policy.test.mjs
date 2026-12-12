// All receipts and GitHub responses here are synthetic offline fixtures.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";
import { decide, modelsReady, hash } from "./review-bound.cjs";
import { preflight } from "./review-preflight.mjs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const models = JSON.parse(read(".github/review-models.json"));
const workflow = read(".github/workflows/review-bound.yml");
const owner = {login:"fixture",id:42,type:"User"};
const current = "gpt-6.3-astra", previous = "gpt-6.2-astra", opus = "claude-opus-5-5", neon = "gemini-4-neon";
const sha = n => String(n).repeat(40), digest = n => Number(n).toString(16).padStart(64,"0");
const base = sha(1), target = sha(2), head = sha(6);
const built = id=>"Built-by: "+id+(id==="human"?"":"\nBuilt-by-effort: high");
const common = {pr_body_sha256:hash(built(current)),pr_number:7,head_sha:head,base_sha:base,author_model:current,author_effort:"high",author_evidence:digest(1)};
const receipt = (model, id) => ({...common,round:3,reviewer_model:model,reviewer_effort:"high",
  evidence:digest(id),verdict:"APPROVE"});
const a = receipt(opus,2), b = receipt(neon,3);
const stamp="2026-12-12T04:00:00Z";
const comment = (data,i=0) => ({id:i+1,user:owner,created_at:stamp,updated_at:stamp,
  body:"<!-- review-bound v1 -->\n```json\n"+JSON.stringify(data)+"\n```"});
const compare=async(x,y)=>({status:x<y?"ahead":"diverged",merge_base_commit:{sha:base}});
const subject = {number:7,head,base,owner,models,target,compare,pr:{user:owner,body:built(current)}};
async function outcome(...records) {
  const author=records[0]?.author_model??current;
  const body=built(author);
  const rows=records.map(r=>author===current?r:{...r,pr_body_sha256:hash(body)});
  if (rows[0]?.history) {
    const {history,...fix}=rows.shift();
    const pairs=[];
    fix.rounds=history.map(({technical,supplementary,...step})=>{
      const add=r=>pairs.push({...step,author_model:current,author_effort:"high",
        reviewer_model:r.model,effort:r.effort,review_id:r.evidence,verdict:r.verdict,
        findings:r.findings,pr_body_sha256:hash(body)});
      return {...step,technical:add(technical),supplementary:add(supplementary)};
    });
    fix.fixes=fix.fixes.map(f=>({...f,id:f.finding,test:f.command}));
    rows.unshift(...pairs,fix);
  }
  return (await decide({...subject,pr:{user:owner,body}},rows.map(comment))).state;
}
const pass = "success", fail = "failure";

test("only the trusted default branch handles completed CI or PR comment events", () => {
  assert.match(workflow,/workflow_run:\s+workflows: \[CI, Review metadata\]\s+types: \[completed\]/);
  assert.match(workflow,/issue_comment:\s+types: \[created, edited, deleted\]/);
  assert.doesNotMatch(workflow,/pull_request_target|workflow_dispatch|download-artifact|\brun:|secrets\./);
  assert.match(workflow,/ref: \$\{\{ github\.sha \}\}/);
  assert.match(workflow,/persist-credentials: false/);
  assert.match(workflow,/sparse-checkout: scripts\/review-bound\.cjs/);
  assert.match(workflow,/statuses: write/);
  const metadata=read(".github/workflows/review-metadata.yml");
  assert.match(metadata,/permissions: \{\}/);
  assert.doesNotMatch(metadata,/uses:|pull_request_target|secrets/);
  assert.equal(workflow.match(/: write/g).length,1);
});

test("missing, partial, repeated, cross-PR, stale or inconsistent approvals block", async () => {
  assert.equal(await outcome(a,b),pass);
  for (const set of [[],[a],[a,a],[a,b,{...a,verdict:"CHANGES"}]]) assert.equal(await outcome(...set),fail);
  for (const patch of [
    {head_sha:sha(5)},{base_sha:target},{pr_number:8},{author_model:opus},{author_evidence:digest(8)},
    {round:2},{round:4},{round:1.5},{verdict:"CLEAR"},{verdict:"NEEDS_EVIDENCE"},
    {reviewer_model:current},{reviewer_model:"constructor"},{reviewer_model:"gemini-4-neon-medium"},
    {reviewer_effort:"medium"},{author_effort:"medium"},{reviewer_effort:undefined},
    {evidence:undefined},{evidence:a.evidence},{evidence:common.author_evidence},
  ]) assert.equal(await outcome(a,{...b,...patch}),fail,JSON.stringify(patch));
  assert.equal(await outcome(b,receipt("gemini-4-neon-high",4)),fail);
});

test("preserves history, exact identities and explicit human attribution", async () => {
  assert.equal(models[current],"openai");
  assert.equal(await outcome({...a,author_model:"human",author_effort:null},
    {...b,author_model:"human",author_effort:null}),pass);
  for (const id of [previous,"gpt","gpt-6.3","gpt-6.3-astra-high","toString",undefined]) {
    assert.equal(await outcome({...a,author_model:id},{...b,author_model:id}),fail);
    assert.equal(await outcome(a,{...b,reviewer_model:id}),fail);
  }
  const historical = {...models,[previous]:"openai"};
  delete historical[current];
  assert.equal(modelsReady(historical,current,[opus,neon]),false);
  assert.equal(historical[previous],"openai");
  assert.equal(modelsReady(models,opus,[current,neon]),true);
  assert.equal(modelsReady({...models,[neon]:"Google"},current,[opus,neon]),false);
  assert.equal(modelsReady(models,current,[current,opus]),false);
  assert.equal(await outcome({...receipt(current,5),author_model:opus},{...b,author_model:opus}),pass);
});

test("only original owner records count and invalid owner data fails closed", async () => {
  for (const patch of [{user:{...owner,id:71}},{user:{...owner,login:"other"}},{updated_at:"edited"},
    {body:"<!-- review-bound v1 -->\n```json\n{\n```"},{body:"## Grouped review evidence"}]) {
    assert.equal((await decide(subject,[comment(a),{...comment(b,1),...patch}])).state,fail);
  }
  assert.equal((await decide(subject,[comment(a),comment(b,1),{...comment(b,2),body:"<!-- review-bound v1 -->"}])).state,fail);
});

function fixed() {
  const history = [1,2,3].map(round=>({
    round,head_sha:sha(round+2),base_sha:base,
    technical:{model:opus,effort:"high",evidence:digest(10+round),verdict:"CHANGES",findings:["gap"]},
    supplementary:{model:current,effort:"high",evidence:digest(20+round),verdict:"CLEAR",findings:[]},
  }));
  const fixes = history.map(row=>({round:row.round,finding:"gap",correction:"Reset the missing reading",
    command:"npm test",before:{sha:row.head_sha,result:"FAIL",evidence:digest(30+row.round)},
    after:{sha:head,result:"PASS",evidence:digest(40+row.round)}}));
  return {...common,verdict:"BUILDER_FIXED",round:3,evidence:digest(9),history,fixes};
}

test("three rounds of corrections are evidence only, never a replacement approval", async () => {
  const fix=fixed(), left={...a,fix_evidence:fix.evidence}, right={...b,fix_evidence:fix.evidence};
  assert.equal(await outcome(fix),fail);
  assert.equal(await outcome(fix,left),fail);
  assert.equal(await outcome(fix,a,b),fail);
  assert.equal(await outcome(left,right),fail);
  assert.equal(await outcome(fix,left,right),pass);
  const mixed=fixed();
  mixed.history[1].head_sha=mixed.fixes[1].before.sha=sha(3);
  mixed.history[1].technical.verdict="NEEDS_EVIDENCE";
  mixed.history[1].supplementary.verdict="FINDINGS";
  mixed.history[1].supplementary.findings=["gap"];
  assert.equal(await outcome(mixed,left,right),pass);
  for (const change of [
    r=>r.history.pop(),r=>r.history[1].round=3,r=>r.history[1].base_sha=target,
    r=>r.history[1].head_sha=sha(9),r=>r.history[1].technical.verdict="CLEAR",
    r=>r.history[2].supplementary.verdict="APPROVE",r=>r.history[0].technical.effort="low",
    r=>r.history[2].technical.findings=[],r=>r.fixes.pop(),r=>r.fixes[1].correction="",
    r=>r.fixes[0].before.result="PASS",r=>r.fixes[0].after.sha=sha(5),
    r=>r.fixes[0].after.evidence=r.fixes[0].before.evidence,
  ]) {
    const bad=fixed();change(bad);
    assert.equal(await outcome(bad,left,right),fail,String(change));
  }
});

const repo="drift-concord", full=owner.login+"/"+repo;
const pr={number:7,user:owner,state:"open",head:{sha:head,repo:{full_name:full}},base:{ref:"main",sha:target,repo:{full_name:full}},
  body:built(current)};
const run={id:8,name:"CI",event:"pull_request",head_sha:head,head_branch:"trial",path:".github/workflows/ci.yml"};
const repository={owner,full_name:full,default_branch:"main",permissions:{push:true}};
async function simulate(eventName, records, options={}) {
  const statuses=[];
  const context={repo:{owner:owner.login,repo},sha:target,ref:"refs/heads/main",eventName,runId:9,
    payload:{repository,issue:{number:7,pull_request:{}},workflow_run:options.run??run}};
  let reads=0, lists=0, tips=0;
  const candidate=options.external?{...pr,user:{id:99}}:options.closed?{...pr,state:"closed"}:
    options.cachedBase?{...pr,base:{...pr.base,sha:base}}:pr;
  const comments=records.map((r,i)=>({...comment(r,i),
    ...(options.edited===i?{updated_at:"edited"}:{}),
    ...(options.foreign===i?{user:{...owner,id:99}}:{})}));
  if (options.between) {
    comments.forEach(c=>c.id*=2);
    const final=records.at(-1);
    for(const step of final.rounds??[final]) { step.technical*=2; step.supplementary*=2; }
    comments.at(-1).body=comment(final).body;
    const prior=records.at(-3);
    comments.splice(-2,0,{...comment({...prior,verdict:"CHANGES"}),id:comments.at(-3).id+1});
  }
  const github={
    rest:{
      pulls:{list:"list",get:async()=>({data:reads++ && options.changeHead ? {...candidate,head:{sha:sha(9)}} :
        reads>1 && options.changedBody?{...candidate,body:pr.body+" "}:candidate})},
      issues:{listComments:"comments"},
      actions:{
        getWorkflow:async()=>({data:{id:33,path:run.path}}),
        getWorkflowRun:async()=>({data:options.ci}),
      },
      repos:{
        getCommit:async()=>({data:options.commit}),
        getBranch:async()=>({data:{commit:{sha:options.moved && tips++?base:target}}}),
        getContent:async ({ref,path})=>{
          assert.equal(ref,target);
          if (path===".github/grouped-reviews.json") {
            return {data:{content:Buffer.from(JSON.stringify(options.archive??{})).toString("base64")}};
          }
          assert.equal(path,".github/review-models.json");
          if (options.failed) throw Error("fixture");
          return {data:{content:Buffer.from(JSON.stringify(models)).toString("base64")}};
        },
        compareCommitsWithBasehead:async({basehead})=>{
          return {data:options.unrelated?{status:"diverged",merge_base_commit:{sha:base}}:
            await compare(...basehead.split("..."))};
        },
        createCommitStatus:async data=>statuses.push(data),
      }
    },
    paginate:async name=>name==="list"?(options.duplicate?[pr,pr]:[pr]):options.revoked && lists++ ? [] : comments,
  };
  const script = workflow.split(/^ +script: \|\n/m)[1];
  const require = createRequire(new URL("../package.json",import.meta.url));
  await runInNewContext("(async () => {\n"+script+"\n})()", {context,github,require,core:{warning(){},info(){}}});
  return statuses;
}

test("the workflow wrapper resolves GitHub heads, binds the exact body and rechecks before publishing", async () => {
  for (const event of ["issue_comment","workflow_run"]) {
    const yes = await simulate(event,[a,b]);
    assert.equal(yes.length,1);
    assert.equal(yes[0].state,pass);
    assert.equal(yes[0].sha,head);
    assert.equal(yes[0].context,"review-bound");
    assert.equal((await simulate(event,[b]))[0].state,fail);
    assert.equal((await simulate(event,[a,b],{revoked:true}))[0].state,fail);
    assert.equal((await simulate(event,[a,b],{failed:true}))[0].state,fail);
    assert.equal((await simulate(event,[a,b],{changeHead:true})).some(s=>s.state===pass),false);
  }
  assert.equal((await simulate("workflow_run",[a,b],{run:{...run,head_sha:sha(5)}})).length,0);
  assert.equal((await simulate("workflow_run",[a,b],{run:{...run,event:"push",head_branch:"main"}}))[0].state,pass);
});

test("preflight requires the active consumer, current proof of delivery, models and owner receipt path", async () => {
  const data = {
    "user":owner, "":repository, "pulls/7":pr,
    "actions/workflows/review-bound.yml":{id:2,state:"active",path:".github/workflows/review-bound.yml"},
    "branches/main":{commit:{sha:target}},
    ["compare/"+target+"..."+head]:{merge_base_commit:{sha:base}},
    ...Object.fromEntries([".github/workflows/review-bound.yml",".github/workflows/review-metadata.yml",
      "scripts/review-bound.cjs","scripts/review-preflight.mjs",".github/review-models.json",
      ".github/grouped-reviews.json"].map(file=>["contents/"+file+"?ref="+target,
        {content:Buffer.from(read(file)).toString("base64")}])) ,
    ["commits/"+head+"/statuses?per_page=100"]:[{context:"review-bound",state:fail,
      description:"v3 #7 "+base+" "+hash(pr.body).slice(0,20)+" waiting for independent approvals",
      creator:{login:"github-actions[bot]"},target_url:"https://github.com/"+full+"/actions/runs/9"}],
    "actions/runs/9":{id:9,workflow_id:2,path:".github/workflows/review-bound.yml",status:"completed",event:"workflow_run",conclusion:"success",head_sha:target},
    "issues/7/comments?per_page=100":[],
  };
  const check = (overrides={},reviewers=[opus+"@high",neon+"@xhigh"],author=current+"@high")=>preflight(async path=>({...data,...overrides})[path],
    full,7,author,reviewers);
  await check();
  for(const second of [current+"@high",opus+"@xhigh",neon+"@medium",neon+"-medium@high",neon])
    await assert.rejects(check({},[opus+"@high",second]));
  await assert.rejects(check({},undefined,current+"@xhigh"));
  await assert.rejects(check({},undefined,"external"));
  for (const bad of [
    {"actions/workflows/review-bound.yml":{state:"disabled_manually"}},
    {"":{...repository,permissions:{push:false}}},
    {["contents/scripts/review-bound.cjs?ref="+target]:{content:""}},
    {"pulls/7":{...pr,body:pr.body+" "}},
    {"actions/runs/9":{...data["actions/runs/9"],path:run.path}},
    {"actions/runs/9":{id:9,workflow_id:2,path:".github/workflows/review-bound.yml",status:"completed",event:"workflow_run",conclusion:"startup_failure",head_sha:target}},
    {"user":{id:7}},{"pulls/7":{...pr,locked:true}},{"issues/7/comments?per_page=100":null},
    {["commits/"+head+"/statuses?per_page=100"]:[]},
    {["commits/"+head+"/statuses?per_page=100"]:[{context:"review-bound",description:"stale"}]},
  ]) await assert.rejects(check(bad));
});

test("archive contains only the six pinned historical candidates", () => {
  const archive=JSON.parse(read(".github/grouped-reviews.json"));
  assert.deepEqual(Object.keys(archive.pulls),["25","26","27","28","30","31"]);
  assert.equal(hash(JSON.stringify(archive)),"054aa6bd9c209ebecf449836c0151993833961148306daa28dcf849866ee8ed9");
});

// Entirely synthetic. A policy row identifies evidence, never a vote.
function group(corrected=false) {
  const pin={candidate:head, reviewed:corrected?sha(5):head, base, round:3,
    digest:digest(100), opus:"APPROVE", astra:corrected?"FINDINGS":"CLEAR"};
  const archive={repository:full,pulls:{7:pin},sources:{},quotaEvidence:digest(101)};
  const records=[], rounds=[], fixes=[];
  for (const round of corrected?[1,2,3]:[3]) {
    const reviewed=corrected?sha(round+2):head;
    const row={head_sha:reviewed,base_sha:base,round};
    const sources=archive.sources[round]={opus:digest(10+round),astra:digest(20+round)};
    const pair={...row,author_model:current,author_effort:"high",effort:"high",
      pr_body_sha256:corrected?digest(60+round):hash(pr.body),evidence_sha256:pin.digest};
    const technical=records.push({...pair,reviewer_model:opus,review_id:sources.opus,
      verdict:"APPROVE",findings:[]});
    const supplementary=records.push({...pair,reviewer_model:current,review_id:sources.astra,
      verdict:pin.astra,findings:corrected?["gap"]:[]});
    rounds.push({...row,technical,supplementary});
    fixes.push({id:"gap",round,finding:"Missing reading",correction:"Reset the reading",test:"npm test",
      before:{sha:reviewed,result:"FAIL",evidence:digest(30+round)},
      after:{sha:head,result:"PASS",evidence:digest(40+round)}});
  }
  const final={head_sha:head,base_sha:base,pr_body_sha256:hash(pr.body),author_model:current,
    author_effort:"high",round:3,mode:"neon-quota-outage",repo:full,pull_number:7,target_sha:target,
    evidence_sha256:pin.digest,quota_evidence_sha256:archive.quotaEvidence};
  records.push(corrected?{...final,kind:"builder_correction",verdict:"BUILDER_FIXED",rounds,fixes,
    reviewed_parent:pin.reviewed,checks:"npm test",check_run_id:11}:
    {...final,kind:"grouped_review",verdict:"RECORDED",technical:1,supplementary:2});
  const commit={sha:head,parents:[{sha:pin.reviewed}]};
  const ci={...run,id:11,repository,head_repository:repository,pull_requests:[{number:7}],
    status:"completed",conclusion:"success",workflow_id:33};
  return {archive,records,commit,ci,pin};
}

async function archived(corrected, change=()=>{}) {
  const fixture=group(corrected);
  change(fixture);
  const result=await simulate("issue_comment",fixture.records,fixture);
  assert.equal(result.length,1);
  return result[0].state;
}

test("only original owner pairs and a bound final receipt can use a pinned candidate",async()=>{
  for (const corrected of [false,true]) {
    assert.equal(await archived(corrected),pass);
    for(const change of [
      f=>f.archive={}, f=>f.pin.candidate=sha(9), f=>f.pin.reviewed=sha(9), f=>f.pin.base=target,
      f=>f.pin.opus="CHANGES", f=>f.pin.astra="UNVERIFIED", f=>f.archive.repository="other/repo",
      f=>f.archive.sources[3].astra=digest(300), f=>f.records.at(-1).quota_evidence_sha256=digest(55),
      f=>f.records.at(-1).target_sha=base, f=>f.records.at(-1).pr_body_sha256=digest(10),
      f=>f.records.at(-1).pull_number=32, f=>f.records.at(-1).mode="waiver",
      f=>f.records.at(-1).evidence_sha256=digest(55), f=>f.records.at(-2).effort="low",
      f=>f.records.at(-2).verdict="APPROVE", f=>f.records.at(-2).verdict="UNVERIFIED",
      f=>f.records.at(-3).findings=["unresolved"], f=>f.records.at(-3).reviewer_model=previous,
      f=>f.records.at(-2).review_id=f.records.at(-3).review_id, f=>f.edited=1, f=>f.foreign=0,
      f=>f.foreign=f.records.length-1, f=>f.records.pop(), f=>f.changedBody=true, f=>f.duplicate=true,
      f=>f.external=true, f=>f.moved=true, f=>f.revoked=true, f=>f.between=true,
      f=>f.records.push({...a,verdict:"CHANGES"}), f=>f.records.push(null),
    ]) assert.equal(await archived(corrected,change),fail,String(change));
  }
});

test("every archived correction needs three pairs, every finding, one parent and exact repository CI",async()=>{
  for(const change of [
    f=>f.records[0].effort="medium", f=>f.records[1].findings=[], f=>f.records[1].verdict="UNVERIFIED",
    f=>f.records[2].base_sha=target, f=>f.records[3].pr_body_sha256=digest(19),
    f=>f.records.at(-1).rounds.pop(), f=>f.records.at(-1).rounds[1].technical=1,
    f=>f.records.at(-1).fixes.pop(), f=>f.records.at(-1).fixes[0].test="",
    f=>f.records.at(-1).fixes[0].before.result="PASS", f=>f.records.at(-1).fixes[0].after.sha=base,
    f=>f.records.at(-1).fixes[1].after.evidence=digest(41), f=>f.unrelated=true,
    f=>f.commit.parents.push({sha:base}), f=>f.commit.parents[0].sha=base, f=>f.commit.sha=target,
    f=>f.ci.conclusion="failure", f=>f.ci.status="queued", f=>f.ci.head_sha=base,
    f=>f.ci.repository={}, f=>f.ci.head_repository={}, f=>f.ci.event="push", f=>f.ci.id=2,
    f=>f.ci.workflow_id=999, f=>f.ci.path="other.yml", f=>f.ci.pull_requests=[],
  ]) assert.equal(await archived(true,change),fail,String(change));
});

test("binds identity, exact effort and body, with a separate external route", async()=>{
  const guest={user:{id:71},body:"External contribution"};
  const ext=[a,b].map(r=>({...r,author_model:"external",author_effort:null,
    pr_body_sha256:hash(guest.body)})).map(comment);
  assert.equal((await decide({...subject,pr:guest},ext)).state,pass);
  assert.equal((await decide({...subject,pr:{...guest,user:owner}},ext)).state,fail);
  for (const body of ["Built-by: "+current,built(current)+" ",built(current)+"\nBuilt-by: human",
    built(current).replace("high","low"),built(current)+"\nBuilt-by-effort: high",comment(a).body]) {
    assert.equal((await decide({...subject,pr:{user:owner,body}},[a,b].map(comment))).state,fail);
  }
  assert.equal(await outcome(a,b,{...a,evidence:digest(5),verdict:"CHANGES",round:1}),fail);
  assert.equal(await outcome(a,{...b,findings:["unresolved"]}),fail);
});

test("no grouped self-authorization or contradictory final evidence", async()=>{
  const fixture=group();
  const {records,pin,archive}=fixture;
  archive.pulls={32:pin};
  records.at(-1).pull_number=32;
  assert.equal((await decide({...subject,pr,number:32,name:full,archive},records.map(comment))).state,fail);
  assert.equal(await archived(true,f=>f.records[4].evidence_sha256=digest(9)),fail);
  assert.equal(await archived(false,f=>f.records.at(-1).findings=["unresolved"]),fail);
  assert.equal(await archived(true,f=>f.records.at(-1).rounds[1].technical="3"),fail);
});

test("no status for closed PRs or unrelated events, metadata edits refresh the same status",async()=>{
  assert.deepEqual(await simulate("issue_comment",[a,b],{closed:true}),[]);
  assert.deepEqual(await simulate("pull_request",[a,b]),[]);
  const metadata={...run,path:".github/workflows/review-metadata.yml"};
  const result=await simulate("workflow_run",[a,b],{run:metadata});
  assert.deepEqual(result.map(r=>[r.context,r.sha,r.state]),[["review-bound",head,pass]]);
  assert.equal((await simulate("issue_comment",[a,b],{cachedBase:true}))[0].state,pass);
});

// The owner retains the original comments and appends only a new target binding.
function refresh(f) {
  const final=f.records.at(-1);
  f.records.push(structuredClone(final));
  final.target_sha=base;
}

test("F1 refresh a grouped attestation after main advances", async()=>{
  assert.equal(await archived(false,refresh),pass);
  assert.equal(await archived(false,f=>{
    refresh(f);
    f.records.splice(-2,0,{...f.records.at(-1),target_sha:sha(0)});
  }),pass);
});

test("F1 refresh a correction with the original six reviews and exact CI", async()=>{
  assert.equal(await archived(true,refresh),pass);
  for (const change of [
    f=>f.ci.conclusion="failure", f=>f.commit.parents[0].sha=base,
    f=>f.records.at(-2).fixes[0].test="different command",
    f=>f.records.at(-1).rounds[2].technical=3,
  ]) assert.equal(await archived(true,f=>{refresh(f);change(f)}),fail);
});

test("F1 refresh cannot skip objections or change evidence",async()=>{
  for(const corrected of [false,true]) {
    for(const change of [
      f=>f.records.pop(), f=>f.records.at(-2).target_sha=target,
      f=>f.records.at(-2).target_sha=sha(9), f=>f.records.at(-2).target_sha="unknown",
      f=>f.records.at(-2).evidence_sha256=digest(450), f=>f.records.at(-2).verdict="CHANGES",
      f=>f.records.at(-2).pr_body_sha256=digest(450), f=>f.edited=f.records.length-2,
      f=>f.foreign=f.records.length-1, f=>f.unrelated=true, f=>f.revoked=true,
      f=>f.records.splice(-1,0,{...f.records[0],verdict:"CHANGES"}),
    ]) assert.equal(await archived(corrected,f=>{refresh(f);change(f)}),fail,String(change));
  }
});

function oldVotes() {
  return [a,b].map((r,i)=>({...r,pr_body_sha256:hash(pr.body+" "),evidence:digest(81+i)}));
}

test("F2 two fresh approvals supersede same-head votes on an older body",async()=>{
  const old=oldVotes();
  assert.equal(await outcome(...old,a,b),pass);
  assert.equal(await outcome(...old,a),fail);
  assert.equal(await outcome(...old,b),fail);
  assert.equal(await outcome(...old,a,{...b,evidence:old[1].evidence}),fail);
  assert.equal(await outcome(...old,{...a,round:2},{...b,round:2}),fail);
  assert.equal(await outcome(a,...old,b),fail);
  assert.equal(await outcome(...old,a,b,{...a,verdict:"CHANGES",evidence:digest(87)}),fail);
  assert.equal(await outcome(a,b,{...old[0],verdict:"CHANGES"}),fail);
  for(const patch of [{pr_body_sha256:"invalid"},{base_sha:target},{pr_number:8},
    {reviewer_effort:"low"},{author_model:previous},{verdict:"UNVERIFIED"},{reviewer_model:current}])
    assert.equal(await outcome({...old[0],...patch},a,b),fail,JSON.stringify(patch));
});

test("F2 stale votes produce the current waiting receipt for preflight",async()=>{
  const [status]=await simulate("issue_comment",oldVotes());
  assert.equal(status.state,fail);
  assert.equal(status.description,"v3 #7 "+base+" "+hash(pr.body).slice(0,20)+" waiting for independent approvals");
});
