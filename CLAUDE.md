# Vinyl Vault Mobile: working agreement

Rules for anyone (human or Claude) changing this repo. Read before touching code.

This repo is the phone front end for [vinyl-value-vault](https://github.com/JakubMini/vinyl-value-vault).
The vault owns the data and the logic; this Worker checks the Cloudflare Access login and forwards
reads to the vault, and the app in `web/` makes the collection fun to browse on a phone.

## Branches, commits, pull requests

- **Never commit to main.** Every piece of work, however small, gets its own branch cut from an
  up-to-date main and lands through a pull request.
- Branch names say what the branch is for: `feat/<thing>`, `fix/<thing>`, `chore/<thing>`, `docs/<thing>`.
- Start every task with: `git switch main && git pull --ff-only && git switch -c <branch>`.
- One PR, one purpose. Commit subjects are imperative and under 72 characters.
- Run `npm run check` (types, typecheck, tests) before pushing.
- The PR body says what changed, how it was verified, and whether the README needed updating.

## The README is for humans

- Written for someone deciding in two minutes whether this project is worth their attention.
- Keep it true: a PR that changes the architecture, setup or roadmap updates the README too.
- Plain English first. Do not inflate: say what is built, what is deployed, what is an idea.

## Cloudflare account: check it first

- This Worker, like the vault, lives only on the **personal account, jakub.m.szypicyn@gmail.com**.
  The work account, jakub@blueskyip.com, must never be used for this project. The service binding
  to the vault only works on the personal account anyway.
- Before any wrangler command that touches Cloudflare (deploy, `secret`, `tail`), run
  `npx wrangler whoami` and confirm it names jakub.m.szypicyn@gmail.com. If not, stop and ask Jakub
  to switch. Never log in on Jakub's behalf.

## Rules

- **Never weaken the login check.** Every `/api/*` request must carry a valid Access token for this
  application (`ACCESS_AUD`) before it reaches the vault. Service bindings skip Access, so this
  check is the only lock. No bypass flag, no dev mode; demo data covers local work.
- The phone only reads. Open a write route on purpose, one at a time, with tests.
- Motion: tilt is measured from a baseline taken when it is switched on (and on recentre), smoothed
  and clamped. Respect `prefers-reduced-motion`. Every tilt or shake interaction has a touch
  alternative.
- `src/access.ts` is a copy of the vault's. Fix bugs in both.
- Tests mock the network (`test/network.ts`) and never touch the internet.
