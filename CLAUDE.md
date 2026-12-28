# Power Law Fund

A venture capital fund simulator for finance courses. The whole game is `index.html`: an engine
section between `// ENGINE START` and `// ENGINE END`, then the interface script.

## Testing: required after every change

After any change to `index.html`, run the tests before committing, pushing or publishing:

```bash
bash tests/run.sh
```

- `tests/engine-sim.js` plays 240 funds with randomized bots that use every action and checks the
  books after every quarter (no NaN, no negative cash, ownership between 0 and 1, every game ends,
  same seed gives the same result).
- `tests/ui-playthrough.js` plays full games through the real interface on a laptop and a phone,
  in Cinematic and Calm modes, and checks page errors, sideways scrolling, stuck screens,
  save/resume, and class and result codes.
- `QUICK=1 bash tests/run.sh` runs one browser playthrough instead of three, for small changes.

Report the results to the user. If anything fails, fix it (or explain it) before committing.
When a change adds a new action or screen, extend the bots in both test files to use it.

Balance changes also need `node tools/calibrate.js index.html 300` (target: typical-player median
net IRR near 11.5%, outcome mix near 35/29/22/14).
