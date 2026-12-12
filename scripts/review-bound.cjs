// Trusted default-branch reader. Never load code or artifacts from a candidate.
"use strict";
const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const hash = value => createHash("sha256").update(value).digest("hex");
const marker = "<!-- review-bound v1 -->";
const sha = x => typeof x === "string" && /^[0-9a-f]{40}$/.test(x);
const digest = x => typeof x === "string" && /^[0-9a-f]{64}$/.test(x);
const text = x => typeof x === "string" && x.trim().length > 0;
const high = effort => ["high","xhigh"].includes(effort);
const astra = "gpt-6.3-astra", opus = "claude-opus-5-5";
const families = new Map([[astra,"openai"],[opus,"anthropic"],["gemini-4-neon","google"]]);
function family(models, id) {
  return families.has(id) && Object.hasOwn(models,id) && models[id] === families.get(id) ? models[id] : null;
}
function modelsReady(models, author, reviewers) {
  const builder = ["external","human"].includes(author) ? author : family(models,author);
  const others = reviewers.map(id => family(models,id));
  return Boolean(builder && others.length === 2 && others.every(f=>f && f !== builder) && others[0] !== others[1]);
}
function check(ok) {
  if (!ok) throw Error("Incomplete or inconsistent review receipt");
}

function declaration(pr, models, owner) {
  const body = pr.body ?? "";
  const fields = body.split(/\r?\n/).filter(line=>/^\s*Built-by(?:-effort)?\s*:/i.test(line));
  const model = fields.find(line=>line.startsWith("Built-by:"))?.slice(9).trim();
  const effort = fields.find(line=>line.startsWith("Built-by-effort:"))?.split(":").slice(1).join(":").trim();
  check(Number.isSafeInteger(pr.user?.id) && pr.user.id > 0);
  if (!fields.length && pr.user.id !== owner.id) return {model:"external", effort:null, body:hash(body)};
  if (model === "human" && fields.length === 1) return {model, effort:null, body:hash(body)};
  check(fields.length === 2 && family(models,model) && high(effort));
  return {model,effort,body:hash(body)};
}

function ownerRecords(comments, owner) {
  const records = new Map();
  let previous = 0;
  for (const c of comments) {
    if (c.user?.id !== owner.id || c.user?.login !== owner.login ||
        c.user?.type !== "User" || !c.body?.trimStart().startsWith(marker)) continue;
    const match = c.body.trim().slice(marker.length).trim().match(/^```json\s+([\s\S]*?)\s*```$/);
    check(match && Number.isSafeInteger(c.id) && c.id > previous && text(c.created_at) &&
      c.created_at === c.updated_at && Number.isFinite(Date.parse(c.created_at)));
    const row = JSON.parse(match[1]);
    check(sha(row?.head_sha) && [1,2,3].includes(row.round));
    records.set(c.id,row);
    previous = c.id;
  }
  return records;
}

function sameRevision(r, s) {
  return r.head_sha === s.head && r.base_sha === s.base && digest(r.pr_body_sha256) &&
    r.author_model === s.author.model && r.author_effort === s.author.effort;
}

function bound(r, s) {
  return sameRevision(r,s) && r.pr_body_sha256 === s.author.body;
}

// Walk back only over consecutive copies of the same owner attestation.
// The newest one must bind the live target. Every earlier target must be
// an ancestor of its successor and preserve the pinned merge base.
async function originalFinal(s, records, keys, index) {
  while (index > 0) {
    const current = records.get(keys[index]);
    const prior = records.get(keys[index-1]);
    if (prior.kind !== current.kind) break;
    check(sha(prior.target_sha) && prior.target_sha !== current.target_sha &&
      isDeepStrictEqual({...prior,target_sha:current.target_sha},current));
    check((await s.compare(prior.target_sha,current.target_sha)).status === "ahead");
    check((await s.compare(prior.target_sha,s.head)).merge_base_commit.sha === s.base);
    index--;
  }
  return index;
}

// Preserve the order of every owner record, including objections between the
// technical and supplemental reports. A summary can never synthesize a vote.
async function pairs(s, records, final, fixed, archived, unique) {
  const steps = fixed ? final.rounds : [final];
  check(Array.isArray(steps) && steps.length === (fixed ? 3 : 1));
  const keys = [...records.keys()];
  const latest = keys.indexOf(final.id);
  const first = archived ? await originalFinal(s,records,keys,latest) : latest;
  let cursor = first - 2 * steps.length;
  check(cursor >= 0);
  const earlier = keys.slice(0,cursor);
  const required = new Map();
  let last = s.base;
  for (const [index,row] of steps.entries()) {
    check(row.round === (fixed ? index+1 : final.round) && sha(row.head_sha) &&
      row.head_sha !== s.base && row.base_sha === s.base);
    check(row.technical === keys[cursor++] && row.supplementary === keys[cursor++]);
    check(!earlier.some(id=>[s.head,row.head_sha].includes(records.get(id).head_sha)));
    if (fixed) {
      check((await s.compare(s.target,row.head_sha)).merge_base_commit.sha === row.base_sha);
      if (last !== row.head_sha) check((await s.compare(last,row.head_sha)).status === "ahead");
    }
    last = row.head_sha;
    const left = records.get(row.technical), right = records.get(row.supplementary);
    check(digest(left.pr_body_sha256) && left.pr_body_sha256 === right.pr_body_sha256);
    for (const [review,model,source,positive,negative] of [
      [left,opus,"opus","APPROVE",["CHANGES","NEEDS_EVIDENCE"]],
      [right,astra,"astra","CLEAR",["FINDINGS"]],
    ]) {
      check(review.round === row.round && review.head_sha === row.head_sha && review.base_sha === row.base_sha &&
        review.author_model === astra && review.author_effort === s.author.effort &&
        review.reviewer_model === model && family(s.models,model) && high(review.effort));
      unique(review.review_id);
      if (archived) {
        check(review.review_id === s.archive.sources[row.round][source]);
        if (review.evidence_sha256 !== undefined) check(review.evidence_sha256 === final.evidence_sha256);
      }
      if (!fixed) check(bound(review,s) && review.evidence_sha256 === final.evidence_sha256);
      check(Array.isArray(review.findings) && new Set(review.findings).size === review.findings.length);
      check(review.verdict === positive ? !review.findings.length :
        fixed && negative.includes(review.verdict) && review.findings.length);
      for (const id of review.findings) {
        check(text(id));
        required.set(row.round+"/"+id,row.head_sha);
      }
    }
  }
  if (!fixed) return;
  check(last !== s.head && (await s.compare(last,s.head)).status === "ahead");
  check(Array.isArray(final.fixes) && final.fixes.length > 0);
  for (const fix of final.fixes) {
    const key = fix.round+"/"+fix.id;
    check([1,2,3].includes(fix.round) && text(fix.id) && required.has(key));
    check(text(fix.finding) && text(fix.correction) && text(fix.test) &&
      fix.before.sha === required.get(key) && fix.before.result === "FAIL" &&
      fix.after.sha === s.head && fix.after.result === "PASS");
    unique(fix.before.evidence);
    unique(fix.after.evidence);
    required.delete(key);
  }
  check(!required.size);
}

async function verifiedCI(s, final, parent) {
  const {api,github,head,name,number} = s;
  check(text(final.checks) && Number.isSafeInteger(final.check_run_id) && final.check_run_id > 0 &&
    final.reviewed_parent === parent);
  const {data:commit} = await github.rest.repos.getCommit({...api,ref:head});
  check(commit.sha === head && commit.parents.length === 1 && commit.parents[0].sha === parent);
  const {actions} = github.rest;
  const {data:ci} = await actions.getWorkflow({...api,workflow_id:"ci.yml"});
  const {data:run} = await actions.getWorkflowRun({...api,run_id:final.check_run_id});
  check(run.id === final.check_run_id && Number.isSafeInteger(ci.id) && run.workflow_id === ci.id &&
    run.path === ".github/workflows/ci.yml" && run.path === ci.path && run.event === "pull_request" &&
    run.head_sha === head && run.repository.full_name === name && run.head_repository.full_name === name &&
    run.status === "completed" && run.conclusion === "success" &&
    run.pull_requests.some(pr=>pr.number === number));
}

async function historical(s, records, final, unique) {
  const {archive,number,head,base,pr,owner} = s;
  const pin = archive?.pulls?.[number];
  check(number !== 32 && pr.user.id === owner.id && pr.head.repo.full_name === s.name &&
    s.author.model === astra && bound(final,s) && !("reviewer_model" in final) &&
    final.mode === "neon-quota-outage" && final.repo === s.name && final.pull_number === number &&
    final.target_sha === s.target && archive.repository === s.name && pin?.candidate === head &&
    pin.base === base && pin.round === 3 && final.round === 3 && pin.opus === "APPROVE" &&
    final.evidence_sha256 === pin.digest && final.quota_evidence_sha256 === archive.quotaEvidence);
  check(final.findings === undefined || (Array.isArray(final.findings) && !final.findings.length));
  unique(pin.digest);
  unique(archive.quotaEvidence);
  const fixed = final.kind === "builder_correction";
  check(fixed ? final.verdict === "BUILDER_FIXED" && pin.astra === "FINDINGS" :
    final.kind === "grouped_review" && final.verdict === "RECORDED" && pin.astra === "CLEAR");
  await pairs(s,records,final,fixed,true,unique);
  const last = fixed ? final.rounds[2] : final;
  check(last.head_sha === pin.reviewed && records.get(last.technical).verdict === pin.opus &&
    records.get(last.supplementary).verdict === pin.astra);
  if (fixed) await verifiedCI(s,final,pin.reviewed);
}

async function decide(subject, comments) {
  const fail = reason => ({state:"failure",reason});
  try {
    const {head,base,owner,models,pr} = subject;
    check(sha(head) && sha(base) && sha(subject.target) && owner.id && owner.login);
    const author = declaration(pr,models,owner);
    const s = {...subject,author};
    const all = ownerRecords(comments,owner);
    const used = new Set();
    function unique(value) { check(digest(value) && !used.has(value)); used.add(value); }
    const [id,last] = [...all].at(-1) ?? [];
    if (last?.mode || last?.kind === "grouped_review") {
      await historical(s,all,{...last,id},unique);
      return {state:"success",reason:"verified historical owner records"};
    }
    const records = [...all].filter(([,r])=>r.head_sha === head);
    if (!records.length) return fail("waiting for independent approvals");
    const {author_evidence} = records[0][1];
    unique(author_evidence);
    const round = Math.max(...records.map(([,r])=>r.round));
    let repair;
    const approvals = new Map();
    for (const [id,r] of records) {
      check(sameRevision(r,s) && r.pr_number === s.number && r.author_evidence === author_evidence);
      const currentBody = r.pr_body_sha256 === author.body;
      unique(r.evidence);
      if (r.verdict === "BUILDER_FIXED") {
        check(currentBody && !repair && r.round === 3 && author.model === astra && !("reviewer_model" in r) && !r.mode);
        await pairs(s,all,{...r,id},true,false,unique);
        repair = r;
        continue;
      }
      const reviewer = family(models,r.reviewer_model);
      check(reviewer && reviewer !== family(models,author.model) && high(r.reviewer_effort));
      check(["CHANGES","NEEDS_EVIDENCE","APPROVE"].includes(r.verdict));
      if (r.verdict === "APPROVE") {
        check(r.findings === undefined || (Array.isArray(r.findings) && !r.findings.length));
      }
      // A description change starts a fresh pair. Never splice votes across
      // descriptions, reuse evidence or reset the highest round on this head.
      if (!currentBody) { approvals.clear(); continue; }
      if (r.verdict !== "APPROVE") { approvals.delete(reviewer); continue; }
      if (r.round === round) approvals.set(reviewer,r);
    }
    if (approvals.size < 2) return fail("waiting for independent approvals");
    check([...approvals.values()].every(r=>r.fix_evidence === repair?.evidence));
    return {state:"success",reason:"two independent approvals"};
  } catch {
    return fail("invalid receipt or unavailable history");
  }
}

module.exports = {decide, modelsReady, publish, declaration, hash, high};

async function publish({github,context,core}) {
  const {repository,issue,workflow_run:run} = context.payload;
  const api = context.repo;
  const name = api.owner+"/"+api.repo;
  const branch = repository.default_branch;
  check(repository.full_name === name && repository.owner.login === api.owner &&
    Number.isSafeInteger(repository.owner.id) && repository.owner.id > 0 &&
    context.ref === "refs/heads/"+branch && sha(context.sha));
  const {pulls,repos,issues} = github.rest;
  const open = () => github.paginate(pulls.list,{...api,state:"open",per_page:100});
  let numbers;
  if (context.eventName === "issue_comment" && issue?.pull_request) {
    numbers = [issue.number];
  } else if (context.eventName === "workflow_run" &&
      [".github/workflows/ci.yml",".github/workflows/review-metadata.yml"].includes(run.path)) {
    const push = run.event === "push" && run.head_branch === branch;
    if (!push && run.event !== "pull_request") return;
    numbers = (await open()).filter(p=>p.base.ref === branch && (push || p.head.sha === run.head_sha))
      .map(p=>p.number);
  } else return;

  const compare = async (left,right) => (await repos.compareCommitsWithBasehead({
    ...api,basehead:left+"..."+right,per_page:1})).data;
  const tip = async () => (await repos.getBranch({...api,branch})).data.commit.sha;
  const policy = async path => {
    const {data} = await repos.getContent({...api,path,ref:context.sha});
    return JSON.parse(Buffer.from(data.content,"base64").toString("utf8"));
  };
  for (const number of numbers) {
    const get = async () => (await pulls.get({...api,pull_number:number})).data;
    const commentsForPR = () => github.paginate(issues.listComments,{...api,issue_number:number,per_page:100});
    const pr = await get();
    const head = pr.head.sha;
    if (pr.state !== "open" || pr.merged || pr.number !== number || !sha(head) ||
        (context.eventName === "workflow_run" && run.event === "pull_request" && run.head_sha !== head)) continue;
    let base = "unknown", result;
    try {
      const target = await tip();
      check(pr.base.repo.full_name === name && pr.base.ref === branch && target === context.sha);
      base = (await compare(target,head)).merge_base_commit.sha;
      const models = await policy(".github/review-models.json");
      const archive = await policy(".github/grouped-reviews.json");
      const comments = await commentsForPR();
      result = await decide({number,head,base,target,models,archive,compare,api,name,github,pr,
        owner:repository.owner},comments);
      if (result.state === "success") {
        const matches = (await open()).filter(p=>p.head.sha === head);
        check(matches.length === 1 && matches[0].number === number && await tip() === target &&
          JSON.stringify(comments) === JSON.stringify(await commentsForPR()));
      }
    } catch {
      result = {state:"failure",reason:"trusted data unavailable or changed"};
      core.warning("Could not confirm trusted review data for #"+number);
    }
    const latest = await get();
    if (latest.head.sha !== head || latest.state !== "open" || latest.merged) continue;
    if (latest.body !== pr.body || latest.base.ref !== branch || latest.base.repo.full_name !== name ||
        latest.user?.id !== pr.user?.id || latest.head.repo?.full_name !== pr.head.repo?.full_name) {
      result = {state:"failure",reason:"PR changed during verification"};
    }
    await repos.createCommitStatus({...api,sha:head,context:"review-bound",state:result.state,
      description:("v3 #"+number+" "+base+" "+hash(pr.body??"").slice(0,20)+" "+result.reason).slice(0,140),
      target_url:"https://github.com/"+name+"/actions/runs/"+context.runId});
  }
}
