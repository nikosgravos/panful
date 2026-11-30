# Taking SIEVE to production

Notes on the stack, costs and build order for running SIEVE as a real service, and what Krillion does. Prices were checked in November 2026 and change often, so confirm them on the live pricing pages before deciding.

## Where SIEVE is now

- Puzzles (`src/content/puzzles/*.json`) and answer lists (`src/content/pools/*.json`) ship as static files on GitHub Pages; a push to master deploys.
- The browser decides what unlocks at New York midnight and checks every filter itself.
- Scores, streaks and the archive live in localStorage (`sieve:results` by permanent puzzle id, `sieve:days`).
- "Most picked" is modelled from familiarity (QRank pageviews and sitelinks), not real players.

Problems for production:

1. **Spoilers:** every future puzzle and every answer's tags are in the public bundle.
2. **Scheduling is a deploy:** moving a puzzle is a commit and a rebuild.
3. **No real data:** clearing the browser loses scores, nothing syncs across devices, and the game never learns what players actually type.
4. **Heavy pages:** a film day downloads the whole 8 MB `film.json` (about 1.5 MB compressed).

## Target architecture

| Data | Store | Why |
|---|---|---|
| Puzzles (definition, date, status, difficulty, vein) | Postgres table `puzzles` | Rescheduling is one `UPDATE`; draft, scheduled and live states; edit history |
| Answer lists | Object storage (Cloudflare R2 or S3) behind the CDN, one immutable versioned file per build (`song.v14.json`) | Large, read-only, cacheable. A puzzle points to a fixed version, so rebuilding a list never changes a live puzzle |
| Users | Postgres `users`: a random device id first, optional Google or email login | Most players never sign up; logging in links their anonymous history |
| Plays | Postgres `plays(user_id, puzzle_id, first_answer, events jsonb, score, walked, finished_at)` | One row per pan; the source for scores, streaks and the archive |
| Pick counts | `picks(puzzle_id, answer_id, count)`, with Postgres upserts at small scale or Redis counters later | Real "most picked", for stats and tuning |
| Analytics | PostHog or Google Analytics | Funnels, drop-off per filter, time spent against the pay clock, real difficulty |

### Serving a pan

- `GET /api/pan/today`: the server works out the New York date from its own clock. It returns the prompt, filter sides and payouts, never a future puzzle, and never which side stays in. The CDN caches it until the next New York midnight.
- `POST /api/pan/:id/step`: the browser sends the answer and the keep or switch choice. The server checks it against the list, counts the pick, and returns the result and receipt. Reading the page can't reveal answers.
- The browser keeps only names and aliases for autocomplete, with no tags. That's a few hundred KB instead of megabytes.

### The Claim Jumper with real players

- **On the live day:** the target is fixed in advance from the familiarity model (or the previous day's real picks), so it's the same for everyone.
- **After the day:** recompute from real picks for the archive and a stats screen ("43% typed Gold"). Feed the real numbers back into the authoring scripts so `puzzle:try` calibrates `popPower` from data.

### Users and privacy

- First visit: create a random id in localStorage and sync plays to the server. Results are already keyed by permanent puzzle id, so local and server history merge cleanly.
- Optional login keeps streaks across devices.
- Compute streaks on the server in New York days, so changing the device clock can't fake them.
- Store as little as possible:
  - keep scores and pick counts, and throw away guests' raw answers;
  - store IP addresses only as salted hashes, for rate limiting;
  - publish a privacy policy and offer account deletion (GDPR).
- Cheap engagement: a "better than X% of players" stat from anonymous scores, and a generated share image per result.

### Authoring

The local admin page (`npm run admin`) already does this against the files: a drag-and-drop calendar, an editor with live preview, Ask Claude and Publish. Its API is in `scripts/admin/api.mjs`. To take it to production:

- Keep the same page and endpoints, but have them read and write the `puzzles` table instead of files, behind an admin login.
- The audit runs on the server; a puzzle with fairness problems can't be scheduled.
- Add live stats (real picks, strike-gold share) to the calendar cards.
- Export content to git as JSON for backup; the database is the source of truth.
- Ask Claude stays a local tool, because it runs Claude Code on your machine. Or run it as a background worker with the Claude Agent SDK.

## Recommended stack

| Job | Pick | Free tier | Paid |
|---|---|---|---|
| Frontend | The existing Vite and React app on **Cloudflare Pages** | Unlimited bandwidth, commercial use allowed | $0 |
| API | **Cloudflare Workers** | 100k requests a day | $5 a month for 10M |
| Database | **Supabase** (Postgres with auth and storage) or **Neon** | Supabase: 500 MB, but projects pause after a week idle and have no backups. Neon: 100 compute-hours and 1 GB per project | Supabase Pro $25 a month (backups, no pausing). Neon: usage-based, about $15 a month for a small app |
| Login | Supabase Auth or **Firebase Auth** | Firebase: 50,000 monthly signed-in users | about $0.0055 per user after that |
| Answer lists | Cloudflare R2 | 10 GB | cents |
| Errors | Sentry | 5k errors a month | $26 a month |
| Analytics | PostHog or Google Analytics | PostHog: 1M events a month; Google Analytics: free | pay per use |
| Domain | any registrar | — | about $10–15 a year |
| Puzzle building | your machine (Wikidata, QRank) | free | $0 |

Avoid hosts that charge per GB for large static files (Vercel, Netlify, AWS without a CDN). Vercel's free Hobby plan also forbids commercial use (ads, paid packs), which forces Pro at $20 a month.

## SIEVE's costs

Usage at 1,000 daily players:

- 10–60 GB of bandwidth a month (10 GB once lists are slimmed);
- about 15k API calls a day;
- about 60 MB of new plays a month;
- about 900k analytics events a month.

| Daily players | Monthly cost | Notes |
|---|---|---|
| 1,000 | **$0** on free tiers, **about $25–30** for comfort | The comfort cost is Supabase Pro for backups. Trim analytics events to stay under PostHog's 1M |
| 10,000 | **about $25–35** | about 600 GB of bandwidth, free on Cloudflare; about 4M requests, within the $5 Workers plan |
| 100,000 | **about $50–150** | A bigger database plan, and Redis for pick counting (about $10–20) |

## Krillion, for reference

Krillion is a daily rare-answer trivia game run by one developer. From its [FAQ](https://krillion.io/faq) and [privacy policy](https://krillion.io/privacy) (effective September 23, 2026):

| Job | Service |
|---|---|
| Hosting and server | Vercel |
| Database | Neon (progress stored under the Firebase account id) |
| Login | Firebase Authentication (optional Google sign-in) |
| Payments | Stripe checkout |
| Analytics | Google Analytics |
| Ads | Mediavine (any purchase removes ads site-wide) |
| Multiplayer and bot protection | Cloudflare (Turnstile) |

How it works:

- **Answers are checked on the server:** "Every answer you type is sent to our server to be checked." The answer lists never reach the browser.
- **Guests:** "website guest daily answers are checked and discarded, not stored." Guest progress, a random player id and purchase tokens live in localStorage.
- **Stored:** finished games (game, score, random id) for the "better than X% of divers" stat; free-practice answers "so we can tune how answers are scored"; signed-in players' history until they ask for deletion.
- **Cookies:** exactly one of its own, and only after a purchase.
- **IP addresses:** used for rate limiting; where kept, stored only as a salted hash.
- **Answer lists:** "aggregating datasets (dictionaries, wiki pages, encyclopedias…), then merging and cleaning the result into one answer set", with aliases that autocorrect also checks.
- **Rarity:** some prompts are scored "entirely mechanically against a familiarity database"; others with "a combination of LLM assistance and a manual pass". The FAQ doesn't say live player answers set rarity.
- **Money:** ads, paid themed packs, and a merch shop. It publishes no player numbers or revenue.

Krillion's estimated monthly costs:

| Daily players | Estimate | Main cost |
|---|---|---|
| 1,000 | $20–40 | The Vercel Pro seat (ads make it commercial) |
| 10,000 | $30–80 | Neon compute |
| 100,000 | $150–500 | Vercel function calls (one per typed answer), Neon, and Firebase past 50k signed-in users |

Two services take a cut of revenue rather than sending a bill:

- **Stripe:** about 2.9% + $0.30 per sale.
- **Mediavine:** keeps a share of ad revenue. Its Journey program accepts sites with 1,000+ monthly sessions from the US, UK, Canada and Australia (since January 2026).

## Build order

1. **Accounts-free sync:** random device id, a `plays` table, results and streaks on the server. This gives the most value for the least change.
2. **Puzzles from the database:** serve `GET /api/pan/today` with a server-side date check, and stop bundling future puzzles.
3. **Server-side checking:** move filter checks to `POST /step`, and ship names and aliases only.
4. **Real picks:** count picks, add the stats screen and "better than X%", and calibrate familiarity from data.
5. **Admin and growth:** an admin page for scheduling, optional Google login, leaderboards and share images.
6. **Money (optional):** ads once traffic qualifies, and paid themed packs through Stripe checkout.

## Sources

- Krillion: [FAQ](https://krillion.io/faq), [privacy policy](https://krillion.io/privacy), [aiidelist.com on its creator and stack](https://aiidelist.com/blog/krillion-creator-kp-ai-technology)
- Vercel: [pricing](https://vercel.com/pricing), [Pro plan](https://vercel.com/docs/plans/pro-plan), [Hobby plan](https://vercel.com/docs/plans/hobby)
- Neon: [pricing](https://neon.com/pricing), [plans and limits](https://neon.com/docs/introduction/limits)
- Firebase Auth: [Identity Platform pricing](https://cloud.google.com/identity-platform/pricing)
- Mediavine: [requirements](https://www.mediavine.com/?p=19304)
