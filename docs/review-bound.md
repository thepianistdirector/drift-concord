# Review receipts

## Before allocating a review

From a trusted checkout of the deployed default branch, substitute the open PR number and actual roles in this example.

```sh
node scripts/review-preflight.mjs "$PR" gpt-6.3-astra@high claude-opus-5-5@high gemini-4-neon@high
```

Use the existing owner session. The CLI makes GET requests only. It compares the deployed workflows, code and policy byte for byte, checks the live head and merge base, validates the author, reviewers and owner comment path, and checks the latest waiting status against its completed Actions run. A successful consumer run can report a failing commit status. A missing, outdated or already satisfied request stops preflight. Stop on any failure. Recheck after changes. Verify the remaining round budget separately. Never request a fourth round.

Use the exact model IDs above and either `high` or `xhigh`, verified against execution records. Declare the author on separate `Built-by:` and `Built-by-effort:` lines. Explicit human authors use `Built-by: human` and omit effort. For a non-owner with neither declaration, verify the contributor and use `external`. Both cases use a literal first argument without an effort suffix and null author effort in receipts. Preserve historical names such as `gpt-6.2-astra` verbatim in history only.

## Trust boundary

The default branch handles PR conversation comment creation, editing and deletion. Completed CI and a separate permissionless metadata notification also wake the reader. Only the default-branch reader can publish the single `review-bound` commit status. It reads the live target and compares it to the PR head. It never runs candidate code or reads artifacts. The draft cannot deploy its own policy. An operator must check the actual status on the latest head, CI on the integration revision, Gauntlet and repository protections independently.

The repository owner verifies the underlying evidence privately before recording it. Preserve the original records. Keep private reports and access details off GitHub. Use one unedited PR conversation comment per record, starting with `<!-- review-bound v1 -->` followed by one fenced JSON object tagged `json`. Additional text, edited records and malformed evidence cannot authorize a result.

Every record binds `head_sha`, `base_sha` (the Git merge base), `round` (1–3), `author_model`, `author_effort` and `pr_body_sha256`. Use lowercase full hashes. Hash the exact UTF-8 body returned by GitHub, including trailing whitespace. Never infer effort from a digest or from a family name.

## Ordinary work

Include `pr_number`, a common `author_evidence` digest and distinct `evidence` digests. Reviews have `reviewer_model`, `reviewer_effort` and `verdict`. Two families independent of the author and each other must record `APPROVE` in the latest round. A later objection withdraws the family's vote. A correction at round 3 uses `BUILDER_FIXED` without a reviewer identity and the correction details below. Both independent approvals must reference its digest in `fix_evidence`.

After a description edit on the same head, keep the original comments. A valid older description hash leaves the status waiting for two fresh votes on the exact new body. Use distinct evidence and preserve the author binding, merge base and round history. Votes separated by a different description cannot combine. A stale correction still blocks. Recheck the round budget before allocating any work.

## Historical batch

This adapts the [Build Commons contract](https://github.com/thepianistdirector/build-commons/blob/83ac4e327a241276479d77bacda5b25272d54f85/.github/review-bound.md) to Drift Concord's flat model registry. The [separate archive](../.github/grouped-reviews.json) pins six candidates and their private evidence digests. No other PR, including the policy PR, qualifies. An empty archive enables no exception. No outage can be inferred from a missing reviewer.

The owner records the actual technical and supplementary results in order. Each pair uses `reviewer_model`, `effort`, a distinct `review_id` matching the round's provider receipt, `verdict` and an array of stable finding IDs in `findings`. Preserve both records' body digest for that round. An objection between records or after the final attestation blocks the historical route.

The separate final owner record binds the current body and revision, `repo`, `pull_number`, live `target_sha`, `mode` set to `neon-quota-outage`, full `evidence_sha256` and `quota_evidence_sha256`. Omit reviewer identity.

- For an unchanged candidate, use `kind` of `grouped_review` and `verdict` of `RECORDED`. Reference numeric `technical` and `supplementary` comment IDs. Both reports need the same evidence digest, no findings and the exact candidate. Opus must approve. Astra must report CLEAR as supplemental evidence only.
- For a corrected candidate, use `builder_correction` and `BUILDER_FIXED`. Include `reviewed_parent`, `checks` and `check_run_id` (the Actions workflow run ID). The sole parent must match the final reviewed commit with Opus APPROVE and Astra FINDINGS. CI must have succeeded for this repository, workflow, PR and exact corrected head.

When the default branch advances, the old attestation stops authorizing the candidate. If the head, merge base and all evidence remain unchanged, the owner can append a copy of the final record changing only `target_sha` to the new tip. Keep the original comment IDs and every earlier record. The reader checks forward ancestry, the unchanged merge base and each consecutive attestation, then revalidates the original reviews and any correction and CI proof. An intervening objection or unverifiable comparison blocks renewal.

## Correction details

Provide three ordered `rounds`, each with `round`, `head_sha`, `base_sha` and the two numeric comment references. Use the real Opus verdict (APPROVE, CHANGES or NEEDS_EVIDENCE) and Astra result (CLEAR or FINDINGS). Every adverse result needs findings. Unverified results block the correction.

Include one entry in `fixes` per round and finding ID, with `round`, `id`, `finding`, `correction`, `test`, and structured `before` and `after` observations. Each observation contains `sha`, `result` (FAIL on the reviewed commit and PASS on the corrected head) and a distinct `evidence` digest. The reader checks ancestry, references and bindings. It cannot inspect private reports or run commands in comments. If proof is missing, leave the gate blocked.

Run `node --test scripts/review-policy.test.mjs` for offline synthetic examples.
