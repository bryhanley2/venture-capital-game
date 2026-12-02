// Session-length model. Part 1 counts what a class session contains (from real games);
// part 2 applies per-action time estimates for fast / typical / careful students.
const fs=require('fs'),vm=require('vm');
const h=fs.readFileSync(require('path').join(__dirname,'..','index.html')+'','utf8');
const src=h.slice(h.indexOf('// ENGINE START'),h.indexOf('// ENGINE END'));
const ctx={Math,console,Object,JSON,String,Number,Array,Infinity,isFinite};vm.createContext(ctx);
vm.runInContext(src+';this.A={skipYear,newGame,endQuarter,byId,checkOptions,invest,sendTermSheet,closeDeal,decide,runCall,updateCall,doSupport,needsAttention,INVEST:()=>INVEST_QS,QUESTIONS,QCOST,get G(){return G}};',ctx);
const A=ctx.A; let seed=1; const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
function play(s,team,opt={}){
  seed=s*977+3; if(opt.deals) vm.runInContext('MODES.class.deals='+opt.deals,ctx); A.newGame({fund:'F',diff:'normal',mode:'class',team,thesis:'Generalist',gp:0.01,seed:String(s),teach:true});
  if(opt.deals) vm.runInContext('MODES.class.deals='+opt.deals,ctx);
  const G=A.G, n={pitches:0,calls:0,invests:0,turns:0,decisions:0,updates:0,support:0,events:0,lessons:0,lobbies:0};
  const keys=A.QUESTIONS.map(q=>q[0]);
  while(!G.over){
    const harvest=G.q>=A.INVEST();
    if(!harvest){ n.lobbies++;
      for(const id of [...G.deals]){ const c=A.byId(id); n.pitches++;
        if(rnd()<0.55&&G.hours>=2){ const pick=[]; for(let t=0;t<3;t++){ const k=keys[Math.floor(rnd()*keys.length)]; if(!pick.includes(k)&&!c.asked.includes(k)&&A.QCOST[k]+pick.reduce((a,x)=>a+A.QCOST[x],0)<=G.hours) pick.push(k);} if(pick.length&&A.runCall(id,pick)) n.calls++; }
        const o=A.checkOptions(c).filter(o=>o.ok); if(!c.pitch&&o.length&&(c.R.team+c.R.market+c.R.traction)/3>5.6&&rnd()<0.8){ A.sendTermSheet(id,o[Math.min(1,o.length-1)].amt); A.closeDeal(id); n.invests++; } } }
    for(const p of [...G.pending]){ if(!(opt.autoPro&&p.type==='prorata')) n.decisions++; const c=A.byId(p.cid); if(p.type!=='prorata'&&rnd()<0.5&&A.updateCall(p.cid)) n.updates++; A.decide(p.pid,p.type==='prorata'?(rnd()<0.7?'full':'pass'):(rnd()<0.6?'accept':'decline')); }
    for(const c of G.companies) if(c.owned&&c.status==='alive'&&c.crisis&&G.hours>=3){ A.doSupport(c.id,c.crisis.fix); n.support++; }
    // one turn card per ended quarter while investing; in the harvest the game fast-forwards to the next decision
    if(!harvest){ A.endQuarter(); n.turns++; }
    else if(opt.built){ A.skipYear(); n.turns++; }
    else if(opt.yearly){ let k=0; do{ A.endQuarter(false); k++; } while(!G.over&&G.q%4!==0&&k<40); n.turns++; }
    else { let k=0; do{ A.endQuarter(false); k++; } while(!G.over&&!A.needsAttention()&&k<40); n.turns++; }
    n.events+=G.events.length; G.events=[];
  }
  n.lessons=G.lessonsSeen.length; return n;
}
function scenario(label,opt){
const runs=[]; for(let s=1;s<=300;s++) runs.push(play(s,'duo',opt));
const keysN=Object.keys(runs[0]); const avg={}; keysN.forEach(k=>avg[k]=runs.reduce((a,r)=>a+r[k],0)/runs.length);
console.log('\n=== '+label+' ===\nPART 1: what a class session contains (300 games, two-partner team, average per game)');
console.log(Object.entries(avg).map(([k,v])=>`  ${k.padEnd(10)} ${v.toFixed(1)}`).join('\n'));
// Part 2: seconds per action [fast, typical, careful] — estimates, not measurements
const T={walkthrough:[60,120,210],lobbies:[6,10,20],pitches:[20,40,75],calls:[25,45,75],invests:[20,35,60] /* term sheet + reading the diligence report */,turns:[4,8,15],decisions:[10,20,40],updates:[8,15,25],support:[8,15,25],events:[3,6,12],lessons:[12,25,50],endgame:[60,150,300],quarterOverhead:[8,20,40]};
if(opt.T) Object.assign(T,opt.T);
const persona=[[0.3,0],[0.5,1],[0.2,2]];
function lognorm(m,sd){ const u=Math.max(rnd(),1e-9),v=rnd(); return m*Math.exp(sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)-sd*sd/2); }
const mins=[]; seed=4242;
for(let i=0;i<5000;i++){
  const r=rnd(); const pi=r<0.3?0:r<0.8?1:2; const speed=lognorm(1,0.2); const g=runs[Math.floor(rnd()*runs.length)];
  let t=T.walkthrough[pi]*lognorm(1,0.3)+T.endgame[pi]*lognorm(1,0.3)+T.quarterOverhead[pi]*g.turns*lognorm(1,0.3);
  for(const k of ['lobbies','pitches','calls','invests','turns','decisions','updates','support','events','lessons']) for(let j=0;j<Math.round(g[k]);j++) t+=T[k][pi]*lognorm(1,0.35);
  mins.push(t*speed/60);
}
mins.sort((a,b)=>a-b); const q=p=>mins[Math.floor(p*mins.length)];
const share=x=>(100*mins.filter(m=>m<=x).length/mins.length).toFixed(0)+'%';
console.log('\nPART 2: estimated playing time, 5,000 simulated students (30% fast, 50% typical, 20% careful)');
console.log(`  median ${q(.5).toFixed(0)} min | 25th pct ${q(.25).toFixed(0)} | 75th pct ${q(.75).toFixed(0)} | 90th pct ${q(.9).toFixed(0)} min`);
console.log(`  finish within 45 min: ${share(45)} | 60 min: ${share(60)} | 75 min: ${share(75)}`);
// where the time goes, for a typical student
const g=avg, typ=Object.fromEntries(['lobbies','pitches','calls','invests','turns','decisions','updates','support','events','lessons'].map(k=>[k,g[k]*T[k][1]/60]));
typ.walkthrough=T.walkthrough[1]/60; typ.endgame=T.endgame[1]/60; typ.overhead=T.quarterOverhead[1]*g.turns/60;
if(opt.detail) console.log('\nWhere a typical student’s time goes (minutes):'); if(opt.detail) Object.entries(typ).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>console.log(`  ${k.padEnd(11)} ${v.toFixed(1)}`));
console.log('  total      ',Object.values(typ).reduce((a,b)=>a+b,0).toFixed(1));

}
// The two instructor settings an A/B test compares. Quick review roughly halves the time per
// year-end decision; teaching moments after the game remove the cards from play time.
for(const [label,quick,lessons] of [['One at a time, teaching during play (default)',false,true],['Quick review, teaching during play',true,true],['One at a time, teaching after the game',false,false],['Quick review, teaching after the game',true,false]]){
  const over={}; if(quick) over.decisions=[5,10,20]; if(!lessons) over.lessons=[0,0,0];
  scenario('Class session · '+label,{built:true,T:over});
}
