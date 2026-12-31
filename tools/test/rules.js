const fs=require('fs'),assert=require('assert'),src=fs.readFileSync(process.argv[2],'utf8');
const a=src.indexOf("const ROWS="),b=src.indexOf("/* ---------- settings");const f=new Function(src.slice(a,b)+';return {resolve,lane,randomFleet,replay,DEF,shipsOf}');const {resolve,lane,randomFleet,replay,DEF}=f();
const ship={name:'Cruiser',kind:'line',cells:[34,35]},sub={name:'Submarine',kind:'line',cells:[37,47,57]},sh={name:'Shield 1',kind:'shield',cells:[37]};
let r=resolve([ship,sub],10,{},'torpedo',30,[],0);assert.deepEqual(r.cells,{30:1,31:1,32:1,33:1,34:2});assert.equal(r.hits,1);assert.equal(r.sunk.length,0);
r=resolve([ship,sub],10,{34:2},'torpedo',30,[],0);assert.equal(r.cells[35],2);assert.equal(r.sunk[0].name,'Cruiser');assert(!(34 in r.cells));
r=resolve([ship,sub,sh],10,{},'torpedo',39,[],1);assert.equal(r.shield,37);assert.equal(r.hits,0);assert.deepEqual(r.cells,{39:1,38:1});
r=resolve([ship,sub,sh],10,{},'torpedo',39,[37],1);assert.equal(r.cells[37],2);
r=resolve([ship,sub],10,{},'torpedo',7,[],2);assert.equal(r.cells[37],2);assert.equal(r.hits,1);
r=resolve([ship,sub],10,{},'torpedo',97,[],3);assert.equal(r.cells[57],2);
r=resolve([ship,sub],10,{},'torpedo',0,[],0);assert.equal(r.hits,0);assert.equal(Object.keys(r.cells).length,10);
for(const N of[10,20])for(let d=0;d<4;d++)assert.equal(lane([0,N-1,0,N*N-N][d],d,N).length,N);
for(let i=0;i<300;i++){const F=randomFleet({...DEF,shields:3});for(const s of F)if(s.kind==='shield')assert(F.some(x=>x.kind!=='shield'&&x.cells.includes(s.cells[0])))}
console.log('rules ok');
// continue until you miss
{const two=[ship,sub,sh],cfg={...DEF,vis:'shared',streak:true},acts=[],marks=[{},{}];
const go=(type,at,c=cfg)=>{const by=replay(['A','B'],acts,c).cur,t=1-by,g=replay(['A','B'],acts,c);acts.push({by,target:t,type,at,res:resolve(two,10,g.boards[t].marks,type,at,g.boards[t].shields,0)});return replay(['A','B'],acts,c).cur===by};
assert(go('shot',34));assert(go('torpedo',30));assert(!go('shot',0));      // A: hit, hit, miss
assert(!go('radar',34));assert(!go('bomb',35));                            // B: radar ends the turn; A: bomb over old hits only ends it
assert(!go('shot',37));                                                    // B: blocked by a Shield
assert(go('bomb',47));                                                     // A: new hits from a bomb
const g=replay(['A','B'],acts,cfg);assert.equal(g.turns[0],2);
assert.equal(replay(['A','B'],acts.slice(0,1),{...cfg,streak:false}).cur,1)}
console.log('streak ok');
