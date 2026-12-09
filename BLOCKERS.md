# Drift Concord — Blockers

Items requiring an owner decision, credentials, spend, or external access are listed here, newest first.

## 2026-12-08 — Three published quests need a text fix on Tanduna

Review of PR #19 found wording defects in DC-Q10, DC-Q13 and DC-Q33, and `tanduna/quests.json` now carries the corrected text:

- **DC-Q10:** the tutorial mission must pass `validateExpeditionManifest`, not only the repository's JSON check.
- **DC-Q13:** the summary now names all five layout rules.
- **DC-Q33:** the quest builds the diff codec; switching the server to diffs is separate work.

The published Tanduna tasks keep the older text. Needs: apply these edits when Tanduna's edit for unclaimed published quests is live.

## 2026-12-08 — Unpublished duplicate tasks on Tanduna

Two earlier submissions were frozen when their reviews requested changes, and every quest in them was later published in a newer plan:

- `tpub_75661f581c8d15e3ec618930d57d4b6b` (proposal `prp_2873e6f712a86794948e6c2ae1a7064a`): 43 tasks for `DC-Q13` to `DC-Q55`, now in `tpub_96200d5d12ad2a0e2609751c8876681d`.
- `tpub_9f27c12c3084f0d2d783b505d8b2f1da` (proposal `prp_c955c8c79685aeaf486391d2b04578f8`): 4 tasks for `DC-Q05` to `DC-Q08`, now in `tpub_9c1a3973e278b3a251cbfee1c40e4599`.

They are not on the roadmap page. `create_correction` is deliberately not used on them, because it would copy quests that are already published. Needs: Tanduna's withdraw for old submissions and their polls; nothing else to do until it ships.

## 2026-12-08 — PR #16 merged with one reviewer family

Gemini 4 Neon was out of quota, so PR #16 merged on GPT-6.2 Astra's approval alone (owner decision `2026-12-08-global-neon-quota-outage-reviews-e09fe8`). Needs: a Neon review of the merged change after the quota reset.

## 2026-12-08 — `review-bound` fails to start on pull request events

Runs triggered by `pull_request_target` end in `startup_failure` with no jobs; runs triggered by PR comments evaluate correctly, so the status is still set once a verdict comment is posted. Not owner-only; fix in a future task.
