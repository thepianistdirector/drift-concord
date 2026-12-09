# Drift Concord — Blockers

Items requiring an owner decision, credentials, spend, or external access are listed here, newest first.

## 2026-12-08 — Three published quests need a text fix on Tanduna

Review of PR #19 found wording defects in DC-Q10, DC-Q13 and DC-Q33, and `tanduna/quests.json` now carries the corrected text:

- **DC-Q10:** the tutorial mission must pass `validateExpeditionManifest`, not only the repository's JSON check.
- **DC-Q13:** the summary now names all five layout rules.
- **DC-Q33:** the quest builds the diff codec; switching the server to diffs is separate work.

The published Tanduna tasks keep the older text. Needs: apply these edits when Tanduna's edit for unclaimed published quests is live.

## 2026-12-08 — PR #16 merged with one reviewer family

Gemini 4 Neon was out of quota, so PR #16 merged on GPT-6.2 Astra's approval alone (owner decision `2026-12-08-global-neon-quota-outage-reviews-e09fe8`). Needs: a Neon review of the merged change after the quota reset.

## 2026-12-08 — `review-bound` fails to start on pull request events

Runs triggered by `pull_request_target` end in `startup_failure` with no jobs; runs triggered by PR comments evaluate correctly, so the status is still set once a verdict comment is posted. Not owner-only; fix in a future task.
