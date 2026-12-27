const {chromium,devices}=require('/opt/node-tools/node_modules/playwright');
const U='http://127.0.0.1:8099/battleships/',assert=require('assert');
const iph={...devices['iPhone 14']};delete iph.defaultBrowserType;
(async()=>{const b=await chromium.launch(),errs=[];
const mk=async n=>{const c=await b.newContext(iph),p=await c.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));return p};
// --- online, three players
const ps=[await mk('A'),await mk('B'),await mk('C')],[A,B,C]=ps,nm=['Ann','Bo<b>','Cy'];
await A.goto(U);await A.screenshot({path:'test/home.png',fullPage:true});
await A.fill('#myName',nm[0]);await A.click('#create');await A.waitForSelector('#codeV:not(:empty)');const code=await A.textContent('#codeV');
for(const[i,p]of[[1,B],[2,C]]){await p.goto(U+'#game-'+code.toLowerCase());assert.equal(await p.inputValue('#joinCode'),code);await p.fill('#myName',nm[i]);await p.click('#join');await p.waitForSelector('#gameV:not([hidden])')}
await A.screenshot({path:'test/place.png'});
for(const p of ps){await p.click('#rnd');await p.click('#ready')}
await B.reload();await B.waitForSelector('#gameV:not([hidden])'); // reload in lobby: seat and fleet must return
assert.equal(await B.isVisible('#setupTools'),false);assert.equal(await B.locator('#bMe .ship').count(),21);
await A.waitForSelector('#startOnline:not([disabled])',{timeout:8000});await A.click('#startOnline');
let turns=0,outage=false,reload=0,over=false;const T0=Date.now();
while(!over&&Date.now()-T0<420000){let acted=false;
 for(const p of ps){
  if(await p.isVisible('#cover')){over=true;break}
  const go=await p.evaluate(()=>document.getElementById('gameG').classList.contains('armed'));
  if(!go)continue;acted=true;turns++;
  if(turns===5){const sp=p.locator('#weap button[data-w=spy]');if(await sp.isEnabled()){await sp.click();await p.locator('#bFoe button').nth(33).click()}}
  if(turns===8){outage=true;await A.request.get(U.replace('battleships/','__down?1'))}
  const w=turns%4===1?'bomb':turns%4===2?'torpedo':'shot',wb=p.locator(`#weap button[data-w=${w}]`);
  if(await wb.isEnabled())await wb.click();
  // hits next to known hits first, otherwise random unseen square
  const i=await p.evaluate(()=>{const c=[...document.querySelectorAll('#bFoe button')],f=c.map((e,i)=>!e.matches('.hit,.miss,.wait')?i:-1).filter(i=>i>=0);const n=f.filter(i=>[i-1,i+1,i-10,i+10].some(j=>c[j]&&c[j].matches('.hit')&&!c[j].matches('.sunk')));const s=n.length?n:f;return s[Math.random()*s.length|0]});
  await p.locator('#bFoe button').nth(i).click();
  if(outage){await p.waitForSelector('#net:not([hidden])');console.log('outage banner shown');await p.waitForTimeout(2500);await A.request.get(U.replace('battleships/','__down?0'));outage=false}
  if(turns===12){await p.waitForTimeout(700);await p.reload();reload++}
  if(turns===14)await p.screenshot({path:'test/play.png',fullPage:true});
 }
 if(!acted)await A.waitForTimeout(250)}
await A.waitForTimeout(3000);
const ends=await Promise.all(ps.map(p=>p.textContent('#covT'))),logs=await Promise.all(ps.map(p=>p.locator('#log li').count()));
console.log('online over',over,'turns',turns,ends,logs);assert(over);assert(ends.every(Boolean));
// --- pass and play with app closed midway
const p=await mk('L');await p.goto(U);await p.click('#localGo');
for(let k=0;k<2;k++){await p.click('#covB');await p.click('#rnd');await p.click('#ready')}
let n=0;for(;n<400;n++){
 await p.click('#covB');const h=await p.textContent('#covT');if(await p.isVisible('#covB2'))break;
 const i=await p.evaluate(()=>{const f=[...document.querySelectorAll('#bFoe button')].map((e,i)=>!e.matches('.hit,.miss')?i:-1).filter(i=>i>=0);return f[Math.random()*f.length|0]});
 await p.locator('#bFoe button').nth(i).click();
 if(await p.isVisible('#covB2'))break;
 if(n===6){const l=await p.locator('#log li').count();await p.reload();await p.click('#localRes');assert(await p.isVisible('#cover'));assert.equal(await p.locator('#bMe button').count(),0);await p.click('#covB');assert.equal(await p.locator('#log li').count(),l);console.log('resume ok')}
 await p.click('#endTurn')}
console.log('local over',await p.textContent('#covT'),n);await p.click('#covB2');assert.equal(await p.isVisible('#localRes'),false);
// --- offline
await p.waitForTimeout(500);await p.context().setOffline(true);await p.reload();assert(await p.isVisible('#localGo'));console.log('offline ok');
const ov=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(ov<=0);
console.log('page errors',errs);await b.close()})().catch(e=>{console.error(e);process.exit(1)});
