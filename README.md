# Power Law Fund — a venture capital game

A playable venture capital fund simulator. You run a 10-year fund: source deals, spend a limited number of diligence calls, manage follow-on reserves and founder support, and get scored on **MOIC**, **TVPI** and **IRR** at the end.

The game is built around how the power law plays out over a fund's life — most of the portfolio looks alike early on, losses resolve before winners, and one or two companies end up deciding the fund.

## Run it

It's a single self-contained page. Open `index.html` in any browser — no build step or install needed.

To serve it locally instead:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Fund economics

- **2 and 20 over a 10-year life.** LPs commit $50M; the 2% fee is charged quarterly on commitments ($10M total).
- **American (deal-by-deal) waterfall.** The GP takes 20% carry on each exit's profit, with a whole-fund clawback test at year 10. No hurdle.
- **Optional GP commitment** (0–5% of the fund) from $2.5M of personal capital, invested alongside LPs with no fees or carry.
- **Gross and net scoring.** Gross MOIC and IRR, plus net TVPI, DPI and IRR to LPs, a J-curve, and an LP view tab.

## How a quarter plays

- **Pitch day.** Founders pitch one at a time: pass, pass and refer, take a diligence call, or invest.
- **Term sheets and confirmatory diligence.** Investing sends a term sheet that locks the price, then the team spends 3 hours checking six areas (references, revenue, cap table, customers, burn, technology and market). Each comes back clear, watch or red flag. With fewer than 3 hours left the check is rushed and covers fewer areas. You then close, ask for a 25% lower price (only after a red flag; the founder may refuse), or walk away: free with a red flag, −3 reputation without one. Red flags are real problems that lower the company's odds. About half of all startups carry one, but a student who covers three or four areas with pitch-stage questions sees red on only 20–25% of term sheets.
- **Rounds run on a clock.** Demand sets the schedule. Hot rounds step the cap up every two weeks (for example $10M, then $14M, then $20M) and close fast. Each diligence call takes about two weeks, so diligence costs price and sometimes the deal.
- **Price moves.** With no lead you can propose a lower cap; cold rounds can be left open and may come back cheaper next quarter, or fill without you.
- **Relationships.** Four fictional co-investor funds and a founder reputation score. Close relationships hold your allocation at the first-close cap in hot rounds, bring referred deals, and help portfolio companies raise.
- **Board decisions.** Pro-rata, bridges and acquisition offers (sell or hold out).
- **Harvest dilemmas (years 4–10).** Once a year the board brings one trade-off that fits the portfolio: a secondary buyer offers cash now for a stake that has leveled off (DPI today against upside later), a competitor offers to buy a struggling company for parts (cutting losses), the board votes on replacing a struggling founder as CEO (a better shot at a turnaround against your reputation with founders), or two companies need an extension round and you can lead only one (extensions are priced near the expected next round, so hot companies cost more). When every company has exited or shut down, **Skip to year 10** jumps straight to the results.
- **Team hours.** Each quarter the team (solo GP 8h, two partners 12h, partners and an analyst 16h) shares one time budget across diligence, update calls and founder support. Questions cost 1–3 hours by depth, and a call's hours also run the round's clock (about a week per 2.5 hours). An update call (2h) before a follow-on, bridge or sale shows the company's fundamentals and, for a bridge, its recovery odds.

## Teaching layer

- **Class session mode** (default): two-year investment period with three founders a quarter, then the harvest plays a year at a time with that year's follow-ons, bridges and offers held for a year-end turn. Checks are a third larger and deal quality slightly higher than in a full fund, so a typical portfolio of about 11 companies still lands near the median real fund. Estimated median play time is about an hour (`node tools/session-length.js`). **Full fund** plays all forty quarters.
- **Teaching moments**: nineteen concepts, including venture versus private equity at the end, each shown the first time it comes up, using the student's own numbers and ending with a discussion question.
- **Field notes**: practitioner notes from the author's Venture Institute (Decile Group, Cohort 7) work and fund experience, written in the author's own words, shown in the Notebook and on teaching cards.
- **Presentation: Cinematic or Calm.** Cinematic is the default. Each screen builds in sequence the first time it appears: the pitch card assembles section by section, call answers arrive one line at a time, headline numbers count up, the J-curve and rate charts draw in, exits land with a burst and write-offs shake. Calm keeps only the small transitions. Entrances are tied to the scene, so they don't replay when a click redraws the same screen. They never block input, and they're off for anyone whose device asks for reduced motion. Instructors can set Presentation per class to A/B test it. It's carried in the class code and appears as the `presentation` column in the CSV.
- **Notebook** tab (lessons, field notes, glossary, fund log) and a discussion guide in the year-10 report.

## Autosave

The game saves to the student's browser after every action and whenever the tab is hidden or closed. Reopening the page offers to resume, including a finished fund (so a result code is never lost to a refresh). Random streams save their exact position, so a resumed game plays out identically to one that was never interrupted. *Start over* clears the save.

## Classroom use

- **Instructor dashboard** (link at the bottom of the start page): create a class to get a class code that fixes the market seed and settings for every student.
- **Students** choose *Join a class*, enter the code and their name, and play. At the end they get a **result code** to submit through the LMS, a form or email.
- **Paste result codes** into the dashboard for a results table, summary, net IRR against real-fund tiers, auto-generated discussion prompts and a CSV export.
- When published, classes and imported results are stored in the page's shared database, readable and writable only by the owner and editors (`db` rule: read and write at `admin`). Students never need write access, so students outside the owner's organization can take part.
- **A/B settings per class**: teaching moments *during play*, *after the game* (recorded silently, shown in the year-10 report) or *off*; year-end decisions *one at a time* or in a *quick review* table. Class codes carry the settings, result codes record them, and the class list shows each class's median play time and returns so two sections can be compared. `node tools/session-length.js` estimates each combination.
- A link ending in `#class-CODE` fills in the class code; `#ch-CODE-SCORE` is a friend challenge.

## Benchmarks and calibration

The end screen compares net IRR with real funds: Carta VC Fund Performance Report, Q1 2025 (2017 vintage) — bottom quartile 5.0%, median 11.5%, top quartile 18.7%, top decile 28.3% — and the S&P 500 10-year return of 13.6% (Cambridge Associates, H1 2025). Deal outcomes are compared with the Correlation Ventures mix: 35% total loss, 29% below cost, 22% at 1–3x, 14% at 3x+.

Company outcomes are tuned with the `CAL` table in `index.html`. To check calibration after a change:

```bash
node tools/calibrate.js index.html 300
```

`DD=1` plays deals through term sheets; `DD=walk` also walks away from every red flag. Walking keeps median IRR about the same or slightly higher with fewer total losses, but a bot that doesn't replace the deals it drops deploys less capital.

## Testing

Every change is tested before it ships:

```bash
bash tests/run.sh
```

This checks that the scripts parse, plays 240 funds through the engine with randomized bots that use every action and checks the fund's books after every quarter, then plays full games through the real interface on a laptop and a phone. `QUICK=1 bash tests/run.sh` runs a shorter version. The same tests run on GitHub for every push (`.github/workflows/test.yml`).

## Project layout

- `index.html` — the whole game (markup, styles and script in one file)
- `tools/calibrate.js` — batch simulator that measures outcomes against the benchmarks
- `tools/session-length.js` — counts what a class session contains and estimates playing time from per-action assumptions

## Live version

The published copy lives as a Claude artifact: https://claude.ai/artifact/8NNMHZC59XXXLUxNKwX5oV

Changes made in this repo don't update that link automatically — bring the updated `index.html` back to Claude to republish it.
