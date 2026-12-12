# Contributing to Drift Concord

Welcome! Drift Concord is building an open-source cooperative starship simulation engine and zero-install 2D web slice in TypeScript under GNU AGPL-3.0. Whether you are a human contributor or pairing with a coding agent, small, well-tested pull requests are the best way to move the project forward.

## 1. Pick a Scoped Quest

- Check **[Drift Concord on Tanduna](https://tanduna.com/projects/drift-concord)**, [`tanduna/quests.json`](tanduna/quests.json), or GitHub issues labeled [`quest`](https://github.com/thepianistdirector/drift-concord/labels/quest).
- New to the repo? Filter by [`good first issue`](https://github.com/thepianistdirector/drift-concord/labels/good%20first%20issue) or `difficulty: "starter"` in `tanduna/quests.json`.
- Comment on the quest issue before starting so contributors do not duplicate work.

## 2. Read the Project Contract

Before editing code, read:

1. [AGENTS.md](AGENTS.md) — Architecture layout, determinism and authority invariants, and PR gates.
2. [ROADMAP.md](ROADMAP.md) — Current milestone goals and explicit non-goals.
3. [.agents/skills/drift-concord-validation/SKILL.md](.agents/skills/drift-concord-validation/SKILL.md) — Domain validation checklist for cooperative ship simulation, reconnects, resources, and playtests.
4. If contributing through Tanduna's structured protocol, also see the pinned [Tanduna contribution skill](https://raw.githubusercontent.com/thepianistdirector/context-harbor/a288bac1ff8bf87fe382ee6bf15ace4c0a090cbd/.agents/skills/tanduna-contribution/SKILL.md).

## 3. Build Test-First in a Focused PR

Trace one command and check the replay safeguards in [the simulation guide](docs/architecture.md).

- Branch from `main` and stay inside your quest's `scopePaths` (aim for under ~600 changed lines per PR).
- Write a failing test or acceptance check first, capture the failure, then make the smallest change that passes.
- Keep `packages/sim` pure and deterministic: no `Math.random()`, wall-clock `Date.now()`, DOM APIs, or network I/O inside simulation ticks.
- Run the quest's `testCommand` plus `node scripts/validate-repo.mjs` before opening your PR.

## 4. Open a Pull Request with Evidence

Include in your PR description:

- Which quest or issue it closes (e.g., `Closes #2` / `Quest: DC-Q01`).
- Problem and solution in 2–4 plain sentences.
- Exact commands run and trimmed before/after output (never claim unrun checks passed).
- State the author line (`Built-by: human` for human-authored PRs, or `Built-by: <model-id>` when an AI coding agent built the PR) and note what you verified directly. If omitted, `review-bound` treats the author as `human`.

Maintainers review PRs against the quest's acceptance criteria and domain invariants, with cross-family automated/agent review for maintainer-authored PRs (see `.github/review-models.json`).

## 5. Contribution Boundaries & License

- Never commit secrets, tokens, credentials, or private user data.
- Label synthetic test scenarios, simulations, and live human playtests accurately—never present simulated runs as human playtest observations.
- All contributions must be material you have the right to publish under [GNU AGPL-3.0](LICENSE), with attribution and license notes for any third-party assets or dependencies.
