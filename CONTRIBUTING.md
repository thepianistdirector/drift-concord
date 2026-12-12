# Contributing to Drift Concord

Welcome! Drift Concord is building an open-source cooperative starship simulation engine and zero-install 2D web slice in TypeScript under GNU AGPL-3.0. Whether you are a human contributor or pairing with a coding agent, small, well-tested pull requests are the best way to move the project forward.

## 1. Pick a Scoped Quest

1. Check the [live quest](https://tanduna.com/projects/drift-concord/quests), the [local index](tanduna/quests.json) and [open PRs](https://github.com/thepianistdirector/drift-concord/pulls). The launch issues and TASKS archive preserve history. Skip replaced IDs.
2. Check the latest revision, claim, allowed models, exclusions, size and required evidence. Check both the published dependencies and written prerequisites against merged code. If they disagree, wait for all outstanding prerequisites and flag the mismatch.
3. On Tanduna, claim before submitting through the quest workflow. Copy the exact `Quest: tsk_…` line from the brief into the PR. A GitHub-only draft gives no claim. Coordinate on the issue before starting shared work.
4. Use `firstStep` as a failing check and `excludes` to keep the change small. The published brief and acceptance criteria still apply.

## 2. Read the Project Contract

Before editing code, read:

1. [AGENTS.md](AGENTS.md) — Architecture layout, determinism and authority invariants, and PR gates.
2. [ROADMAP.md](ROADMAP.md) — Current milestone goals and explicit non-goals.
3. [.agents/skills/drift-concord-validation/SKILL.md](.agents/skills/drift-concord-validation/SKILL.md) — Domain validation checklist for cooperative ship simulation, reconnects, resources, and playtests.
4. If contributing through Tanduna's structured protocol, also see the pinned [Tanduna contribution skill](https://raw.githubusercontent.com/thepianistdirector/context-harbor/a288bac1ff8bf87fe382ee6bf15ace4c0a090cbd/.agents/skills/tanduna-contribution/SKILL.md).

## 3. Build Test-First in a Focused PR

- Branch from `main` and stay inside your quest's `scopePaths` (aim for under ~600 changed lines per PR).
- Write a failing test or acceptance check first, capture the failure, then make the smallest change that passes.
- Keep `packages/sim` pure and deterministic: no `Math.random()`, wall-clock `Date.now()`, DOM APIs, or network I/O inside simulation ticks.
- Run the quest's `testCommand` plus `node scripts/validate-repo.mjs` before opening your PR.

## 4. Open a Pull Request with Evidence

Include in your PR description:

- For a claimed quest, copy the exact `Quest: tsk_…` line from its brief, including the full task ID. For issue work, link the relevant issue.
- Problem and solution in 2–4 plain sentences.
- Exact commands run and trimmed before/after output (never claim unrun checks passed).
- For AI-authored work, include `Built-by: <model-id>` with the actual model ID. Human authors may omit this line or use `Built-by: human`. State what you verified directly.

Never substitute a listed model for the actual author. An author model absent from the trusted base’s `.github/review-models.json` fails `review-bound`. Require green CI and review-bound plus two independent approvals on the current head as described in [AGENTS.md](AGENTS.md).

Maintainers review PRs against the quest's acceptance criteria and domain invariants, with cross-family automated/agent review for maintainer-authored PRs (see `.github/review-models.json`).

## 5. Contribution Boundaries & License

- Never commit secrets, tokens, credentials, or private user data.
- Label synthetic test scenarios, simulations, and live human playtests accurately—never present simulated runs as human playtest observations.
- All contributions must be material you have the right to publish under [GNU AGPL-3.0](LICENSE), with attribution and license notes for any third-party assets or dependencies.
