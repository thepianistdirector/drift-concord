# Drift Concord — Blockers

Items requiring an owner decision, credentials, spend, or external access are listed here, newest first.

## 2026-12-08 — PR #16 merged with one reviewer family

Gemini 4 Neon was out of quota, so PR #16 merged on GPT-6.2 Astra's approval alone (owner decision `2026-12-08-global-neon-quota-outage-reviews-e09fe8`). Needs: a Neon review of the merged change after the quota reset.

## 2026-12-08 — `review-bound` fails to start on pull request events

Runs triggered by `pull_request_target` end in `startup_failure` with no jobs; runs triggered by PR comments evaluate correctly, so the status is still set once a verdict comment is posted. Not owner-only; fix in a future task.
