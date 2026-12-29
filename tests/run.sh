#!/usr/bin/env bash
# Runs every test. Use before each commit or publish:  bash tests/run.sh
# Quick mode (engine simulation + one browser playthrough):  QUICK=1 bash tests/run.sh
set -u
cd "$(dirname "$0")/.."
status=0
echo "== Syntax check"
node -e "
const h=require('fs').readFileSync('index.html','utf8');
const ss=[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
let bad=0; ss.forEach((x,i)=>{ try{ new Function(x); }catch(e){ console.log('FAIL: script',i,e.message); bad=1; } });
if(!bad) console.log('PASS: '+ss.length+' scripts parse'); process.exit(bad);" || status=1
echo "== Engine simulation"
node tests/engine-sim.js index.html "${GAMES:-1000}" || status=1
echo "== Browser playthroughs"
node tests/ui-playthrough.js index.html || status=1
if [ $status -eq 0 ]; then echo "ALL TESTS PASSED"; else echo "TESTS FAILED"; fi
exit $status
