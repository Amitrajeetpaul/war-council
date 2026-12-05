# WAR COUNCIL: ten AI generals argue over your attack

An advisory strategy war room for Clash of Clans. Instead of one chatbot guessing, a team of
specialised AI agents **propose, argue, critique and verify** an attack plan before you risk it.
It only gives advice. It never touches, automates or modifies the game.

**Live app:** https://war-council-ochre.vercel.app

## Try it in 30 seconds
Open the live app and press **Live Demo**. A sample enemy base is already loaded. Click
*Scan this base*, then *Looks right, make my plan*, and watch the council work.
The demo needs no API key.

## How it works
1. **Show the base.** Upload a screenshot (drag and drop, click, or paste).
2. **Check what we found.** The scout lists every building with plain-language meanings.
3. **Get your plan.** The council debates and returns one plan: where to attack from, what to
   bring, a timed step list, risks, and a verification badge. The plan is drawn on your photo.

### The council (built on Google ADK)
| Step | Agents | What happens |
|------|--------|--------------|
| Round 1 (parallel) | Fox, Owl, Lion | Each proposes a plan from their own specialty, without seeing the others |
| Round 2 (parallel) | Fox, Owl, Lion | Each reads the others' proposals and files objections addressed to a specific general |
| Round 3 (parallel, deep mode) | Fox, Owl, Lion | Each answers the objections aimed at them: concede or hold |
| Plan | Jackal | Resolves the objections into one plan |
| Vote (deep mode) | Fox, Owl, Lion | Each votes on Jackal's plan; a majority against forces a revision |
| Critic loop (max 3) | Porcupine, accused general, Jackal | Critic rejects or approves; the accused general defends; Jackal revises |
| Rules check | Tortoise | **Plain code, not AI**: checks capacities, unlocked units and levels |
| Raid script | Falcon | Timed callouts and emergency responses |

Code: [server/adkCouncil.ts](server/adkCouncil.ts) (ADK `ParallelAgent`, `SequentialAgent`,
`LoopAgent` plus custom agents), streamed to the browser as server-sent events. If the ADK path
fails, the app falls back to a direct-API council in [src/App.tsx](src/App.tsx).

### Rules only mode (saves AI quota)
Choose **Rules only** under "How should the plan be made?" to use the AI for the scan only (1 call per base). The rule engine then
builds and checks the whole plan with no debate. **Quick debate** costs about 10 to 14 AI calls and **Deep debate** about 16 to 20.
With a free-tier key (about 20 requests per model per day) Rules only lets you plan many more bases.

### Works with no AI key
If the server has no Gemini key, the app starts in Rules only mode and offers **Place the buildings by hand**: pick a building type
and tap its position on the photo. The weak points, the plan, the checks and the 3D replay all work without any AI call.

### Attack goal
Before planning, choose **Loot**, **Trophies** or **War 3-star**. The goal changes the entry side (toward the storages for
loot, toward the Town Hall for trophies, the easiest side for war), the army (Goblin-heavy for loot, leaner for trophies,
full capacity for war), the Clan Castle advice, and the rules the plan is checked against.

### Rule engine (deterministic, no AI)
[src/rules/](src/rules) holds the game rules in code: which defenses hit air or ground, what each troop targets,
a base analysis that ranks the four sides from easiest to hardest, a reference-plan composer, a validator with
13 checks, and an automatic repair step. The agents receive its facts and reference plan, the Critic loop uses its
verdicts, and every plan is corrected before Falcon writes the raid script. The plan card shows what it checked.
Capacity numbers change with game versions, so they come from the player (Army capacity / Spell capacity fields),
not from hard-coded tables.

**Measured (reproduce with the scripts):**
| Test | Result |
|------|--------|
| Rule-composed plans passing every hard rule (`npx tsx scripts/eval-rules.ts 1000`) | 1000/1000 |
| Injected agent mistakes detected / repaired (same script) | 96% / 100% |
| Real agents, first draft passes all hard rules (`scripts/eval-agents.ts`, 5 cases) | 80% (was 20% before housing numbers were added to the prompt) |
| Real agents, after the Critic loop / after rule correction (5 cases) | 100% / 100% |

These measure rule compliance on generated bases, not whether a plan would win a real battle. Five real-agent
cases is a small sample.

### Scout accuracy (measured honestly)
`scripts/eval-scout.ts` scores the scout against human-labelled images from the CC BY 4.0 Find This Base dataset
(large Town Hall 13 bases, a hard case). A find counts only if the position is within 5% of the image.

| Scout version | Right place, any type | Right place and type | Town Hall |
|---|---|---|---|
| Original (0-1 coordinates) | 11% recall, 72% precision | 2% | 28% |
| Gemini's native box format + real per-Town-Hall defense counts in the prompt | 40% recall, 63% precision | 7% | 47% |

Finding the right building *type* is still the weakest part. Always check the scan in step 2, or place buildings by hand.

### Weak points
After scanning your own base, step 2 shows **Where this base is weak**: lightly defended sides, anti-air gaps, sides with
little splash damage, a Town Hall near an edge, exposed storages, and defenses the scan did not find compared with what
that Town Hall can have. Each comes with the move that exploits it. It also lists what no screenshot can show (traps,
Clan Castle troops, building levels). The agents receive the same list.

### Real game data
Troop housing space, unlock levels, defense targeting, army/spell/Clan Castle capacity per Town Hall come from the MIT-licensed
[clash-of-clans-data](https://github.com/chiefpansancolt/clash-of-clans-data) package (v0.19.1), converted by
`scripts/build-game-data.ts`. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Because of it, the rule engine can reject
units that don't exist at your Town Hall and cap the army at the real maximum even if you haven't entered your capacity.

### Learning from results
Under each plan you can mark it **Worked / Didn't work** and enter the stars you got. Plans that worked are stored
(in your browser, and synced to your account if you sign in) and shown to the generals as examples the next time you
attack a similar base (same Town Hall +/- 1, similar anti-air). They are examples only: the rules always win.
"Export my plan data" downloads everything as JSON Lines, which can later be used to fine-tune a model.

### Attack replay
Step 3 opens an animated 3D replay of the plan: troops march along the planned path, spells land on time, defenses
fire and towers fall, with a scrubber and live callouts. It is a visual walkthrough, not a prediction.

### Other screens
Live Raid (timed callouts and emergency buttons), Village Planner, War Library (editable game
knowledge with citations), a 3D / top-down war table, accounts with sync across devices.

## Run locally
```bash
npm install            # .npmrc enables legacy-peer-deps
cp .env.example .env.local
# set GEMINI_API_KEY in .env.local, then:
npm run dev            # http://localhost:3000
```
Local accounts use a SQLite file in `.data/`. Set `DATABASE_URL` to use Postgres.

## Deploy to Vercel
Set these environment variables, then deploy:

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | Required for live scans and the council (not for the Live Demo) |
| `DATABASE_URL` | Postgres (for example Neon) for accounts and sync |
| `SESSION_SECRET` | Random string used to sign login cookies |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | Optional model overrides |

`scripts/set-gemini-key.sh "<key>"` publishes a new Gemini key to Vercel and redeploys.
Never commit keys. `.env*` is gitignored.

## Tech
React 19, TypeScript, Tailwind 4, Vite, React Three Fiber, Express, Google ADK (`@google/adk`),
Gemini (`@google/genai`), Postgres / SQLite.

## Honest limits
- The agents are separate model calls orchestrated by ADK, not autonomous agents with tools.
- The Live Demo replays a stored result for the sample photo so it always works.
- Early-game library entries are marked **Unconfirmed** until you verify them in game.
- The free Gemini tier allows roughly 20 requests per model per day, and one council run uses
  about 10. Use a billing-enabled key for heavy use.
- Plans are advice and are not guaranteed to win.

*Fan project. Clash of Clans is a trademark of Supercell. This app is not affiliated with or endorsed by Supercell.*
