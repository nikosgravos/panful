# Taking PANFUL to production

Stack, costs and a step-by-step migration. Prices checked November 2026; confirm before deciding.

## Today, and why it can't scale

Puzzles and answer lists ship as static files on GitHub Pages; the browser unlocks pans at New York midnight and checks every sieve itself; scores live in localStorage (`panful:results` by puzzle id, `panful:days`); "most picked" is modelled from familiarity.

1. **Spoilers:** future puzzles and every answer's tags are in the public bundle.
2. **Scheduling is a deploy.**
3. **No real data:** scores don't sync, and real picks are never seen.
4. **Heavy pages:** a film day downloads an 8 MB list (1.5 MB compressed).

## Migration, step by step

Each step is shippable alone and maps to one folder (see the README's Layout).

| Step | Change | Folder |
|---|---|---|
| 1. Sync without accounts | Random device id in localStorage; `plays` table; scores and streaks computed on the server in New York days | `src/ui/results.ts` → API |
| 2. Puzzles from a database | `GET /api/pan/today` returns the prompt and pan count, never future pans or the sieves' rules (they come back one pan at a time); CDN-cached until midnight | `src/content/` → `puzzles` table |
| 3. Server-side checking | `POST /api/pan/:id/step` runs the engine on the server; the browser gets names and aliases only (a few hundred KB) | `src/engine/` shared by client and API |
| 4. Real picks | `picks` counts; real scores for the result screen's curve and "Beat X%" (`setScoreSource` in `src/content/scores.ts`, now an estimated bell curve); stats screen; calibrate `popPower` from data. Results and scores are per day (five rounds) | API + `scripts/puzzles/` |
| 5. Admin online | Same admin page and endpoints, backed by the `puzzles` table behind a login; the audit blocks unfair pans | `src/admin/`, `scripts/admin/api.mjs` |
| 6. Money (optional) | Ads once traffic qualifies; paid themed packs via Stripe | — |

Answer lists stay offline jobs (`scripts/pools/`), published as immutable versioned files (`song.v14.json`) to object storage; a puzzle pins a version, so rebuilds never change a live pan.

## Data model

| Data | Store |
|---|---|
| Puzzles (definition, date, status, difficulty, vein) | Postgres `puzzles` |
| Answer lists | R2/S3 behind the CDN, versioned |
| Users | Postgres `users`: device id first, optional Google/email login that links history |
| Plays | `plays(user_id, puzzle_id, first_answer, events jsonb, score, walked, finished_at)` |
| Pick counts | `picks(puzzle_id, answer_id, count)`; Redis counters at scale |
| Analytics | PostHog or Google Analytics: funnels, drop-off per sieve, pans used per day |

Privacy: keep scores and pick counts, discard guests' raw answers, hash IPs (salted) for rate limiting, publish a privacy policy and offer deletion (GDPR).

## Recommended stack

| Job | Pick | Free tier | Paid |
|---|---|---|---|
| Frontend | This Vite + React app on Cloudflare Pages | unlimited bandwidth, commercial OK | $0 |
| API | Cloudflare Workers | 100k requests/day | $5/mo for 10M |
| Database | Supabase (Postgres + auth) or Neon | Supabase 500 MB (pauses when idle, no backups); Neon 1 GB | Supabase Pro $25/mo; Neon ~$15/mo |
| Login | Supabase Auth or Firebase Auth | Firebase 50k monthly users | ~$0.0055/user after |
| Lists | Cloudflare R2 | 10 GB | cents |
| Errors | Sentry | 5k/mo | $26/mo |
| Analytics | PostHog / Google Analytics | 1M events/mo / free | usage |

Avoid per-GB static hosting (Vercel, Netlify, bare AWS); Vercel Hobby also forbids commercial use.

| Daily players | Monthly cost |
|---|---|
| 1,000 | $0 on free tiers; ~$25–30 with Supabase Pro backups |
| 10,000 | ~$25–35 (≈600 GB bandwidth free on Cloudflare, ~4M requests) |
| 100,000 | ~$50–150 (bigger database, Redis for picks) |

## Krillion, for reference

A one-developer daily rare-answer game ([FAQ](https://krillion.io/faq), [privacy](https://krillion.io/privacy)): Vercel hosting, Neon database, optional Firebase Google login, Stripe, Google Analytics, Mediavine ads, Cloudflare Turnstile.

- Answers are checked on the server; lists never reach the browser. Guest answers are checked and discarded.
- Stores finished games (score, random id) for "better than X%", practice answers for tuning, signed-in history.
- Lists aggregate dictionaries and wikis into one answer set with aliases; rarity comes from a familiarity database, plus an LLM and manual pass for some prompts.
- Estimated cost: $20–40/mo at 1k daily players (the Vercel Pro seat), $30–80 at 10k, $150–500 at 100k. Stripe takes ~2.9% + $0.30 per sale; Mediavine a share of ad revenue (Journey: 1,000+ monthly sessions from US/UK/CA/AU).
