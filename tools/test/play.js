const {chromium,devices}=require('/opt/node-tools/node_modules/playwright'),assert=require('assert');
const U=process.env.U||'http://127.0.0.1:8099/battleships/',D=process.env.SHOTS||'/tmp/',part=process.argv[2];
const iph={...devices['iPhone 14'],deviceScaleFactor:1.5};delete iph.defaultBrowserType;
const fleets={},spyOn=async p=>{const n=(await p.textContent('#msg b')).replace(', set up your fleet','');return n},cells=p=>p.evaluate(()=>[...document.querySelectorAll('#bMe button')].flatMap((b,i)=>b.getAttribute('aria-label').includes(',')?[i]:[]));
const pick=async p=>{const nm=await p.textContent('#tabs .foe[aria-pressed=true] span');return p.evaluate(ships=>{const c=[...document.querySelectorAll('#bFoe button')],N=Math.sqrt(c.length),f=c.map((e,i)=>!e.matches('.hit,.miss,.wait')?i:-1).filter(i=>i>=0),n=f.filter(i=>[i-1,i+1,i-N,i+N].some(j=>c[j]&&c[j].matches('.hit'))),s=n.length&&Math.random()<.8?n:f;const k=f.filter(i=>ships.includes(i)),z=k.length&&Math.random()<.45?k:s;return z[Math.random()*z.length|0]},fleets[nm]||[])};
const want=['spy','wide','bomb','radar','torpedo'];
async function turn(p,seen){ // one full go; returns weapon
  let w='shot';for(const k of want){const b=p.locator(`#weap [data-w=${k}]`);if(await b.count()&&await b.isEnabled()&&Math.random()<.5){w=k;break}}
  if(w!=='shot')await p.click(`#weap [data-w=${w}]`);
  let i=await pick(p);await p.locator('#bFoe button').nth(i).click({force:true});if(w==='torpedo'&&Math.random()<.6)await p.locator('.arr').nth(Math.random()*4|0).click();const lab=await p.textContent('#act');assert(/^(Fire|Launch|Bomb|Scan|Spy)/.test(lab),lab);await p.click('#act');seen[w]=(seen[w]||0)+1;return w}
(async()=>{const b=await chromium.launch(process.env.U?{proxy:{server:process.env.HTTPS_PROXY}}:{}),errs=[];const mk=async(o=iph)=>{const p=await(await b.newContext({reducedMotion:process.env.SLOW?'no-preference':'reduce',...o})).newPage();if(part==='online'&&!process.env.U)await p.addInitScript(()=>{const s=setTimeout;window.setTimeout=(f,t,...a)=>s(f,t===2000?200:t,...a)});p.on('pageerror',e=>errs.push(e.stack));return p};const seen={};
if(part==='local'){for(const np of[2,3]){const p=await mk();await p.goto(U);await p.click('#goLocal');await p.click(`#np [data-n="${np}"]`);await p.click('#localGo');
  for(let k=0;k<np;k++){await p.click('#covB');
    for(let s=0;s<15;s++){await p.click('[data-shuffle]');assert(await p.evaluate(()=>{const s=document.querySelector('.sh').style.gridArea.split('/').map(parseFloat);return [...document.querySelectorAll('#bMe .ship')].some(e=>{const c=getComputedStyle(e),r=+c.gridRowStart,q=+c.gridColumnStart,R=parseInt(c.gridRowEnd.replace('span',''))||1,Q=parseInt(c.gridColumnEnd.replace('span',''))||1;return s[0]>=r&&s[0]<r+R&&s[1]>=q&&s[1]<q+Q})}),'shield off ship')}
    if(!k&&np===2){ // drag a ship after shuffling, then tap to turn
      const get=()=>p.evaluate(()=>[...document.querySelectorAll('#bMe .ship')].map(e=>e.className+e.style.gridArea));const bb=await p.locator('#bMe').boundingBox();let moved=0,turned=0;
      for(let t=0;t<6;t++){await p.click('[data-shuffle]');const a=await get(),s=await p.locator('#bMe .ship').first().boundingBox();const x=s.x+s.width/2,y=s.y+s.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2,{steps:6});if(!t)await p.screenshot({path:D+'drag.png'});await p.mouse.up();const c=await get();if(c+''!==a+'')moved++;const s2=await p.locator('#bMe .ship').first().boundingBox();await p.mouse.click(s2.x+s2.width/2,s2.y+s2.height/2);if((await get())[0].includes(' h')!==c[0].includes(' h'))turned++;assert.equal(await p.locator('#bMe .sh').count(),1)}
      console.log('moved',moved,'turned',turned);assert(moved>=5&&turned>=5)}
    fleets[await spyOn(p)]=await cells(p);await p.click('#act')}
  let n=0;for(;n<900;n++){if(await p.isVisible('#covB2'))break;await p.click('#covB');
    if(n===7){await p.reload();await p.click('#localRes');assert(await p.isVisible('#cover'));await p.click('#covB')}
    const w=await turn(p,seen);await p.waitForSelector('#popB',{state:'visible'});if(w==='spy'){if(seen.spy===1)await p.waitForTimeout(300),await p.screenshot({path:D+'spy.png'});assert.match(await p.textContent('#popB'),/Now take/);await p.click('#popB');const i=await pick(p);await p.locator('#bFoe button').nth(i).click({force:true});await p.click('#act');await p.waitForSelector('#popB',{state:'visible'})}
    if(w==='wide'&&seen.wide===1){await p.waitForTimeout(300);await p.screenshot({path:D+'wide.png'})}
    if(n===20&&np===2){await p.reload();await p.click('#localRes');await p.click('#covB');await p.waitForSelector('#popB',{state:'visible'})}
    const bt=await p.textContent('#popB');assert(/End turn|See who/.test(bt),bt);await p.click('#popB')}
  console.log(np,'players:',await p.textContent('#covT'),n,JSON.stringify(seen));await p.screenshot({path:D+`over${np}.png`});assert(n<900);await p.click('#covB');await p.click('#act');assert(await p.isVisible('#goOnline'))}}
if(part==='online'){const NP=+process.argv[3]||3,ps=[];for(let i=0;i<NP;i++)ps.push(await mk());const A=ps[0];await A.goto(U);await A.click('#goOnline');await A.fill('#myName','Test 1');await A.click('#create');await A.waitForSelector('#gameV:not([hidden])',{timeout:20000});const code=await A.textContent('#codeV');
  for(let k=1;k<NP;k++){const p=ps[k];await p.goto(U+'#game-'+code.toLowerCase());assert.equal(await p.inputValue('#joinCode'),code);if(k===1)await p.screenshot({path:D+'join.png'});await p.fill('#myName',['','B<i>o','Cy'][k]);await p.click('#join');await p.waitForSelector('#gameV:not([hidden])')}
  for(const[k,p]of ps.entries()){await p.click('[data-shuffle]');fleets[['Test 1','B<i>o','Cy'][k]]=await cells(p);await p.click('#act')}
  await A.waitForFunction(()=>document.querySelector('#act').textContent==='Start battle'&&!document.querySelector('#act').disabled);await A.screenshot({path:D+'lobby.png'});await A.click('#act');
  let n=0,over=false;const T=Date.now();while(!over&&Date.now()-T<+(process.env.MAX||200000)){let did=false;for(const p of ps){
    if(await p.isVisible('#cover')){over=true;break}
    if(await p.isVisible('#popB')){if(n===5)await p.screenshot({path:D+'onpop.png'});await p.click('#popB');did=true}
    if(await p.evaluate(()=>document.querySelector('#gameV').classList.contains('armed'))){assert(await p.evaluate(()=>document.querySelector('#pFoe').classList.contains('on')));const w=await turn(p,seen);if(w!=='spy')n++;did=true;if(n===9){await p.waitForTimeout(900);await p.reload();await p.waitForSelector('#gameV:not([hidden])');n++}}}
    if(!did)await A.waitForTimeout(100)}
  await A.waitForTimeout(2500);for(const p of ps)for(let k=0;k<4&&await p.isVisible('#popB');k++)await p.click('#popB');
  console.log('online over',over,n,Math.round((Date.now()-T)/1000)+'s',await Promise.all(ps.map(p=>p.textContent('#covT'))),JSON.stringify(seen));assert(over)}
if(part==='views'){for(const[nm,o]of[['se',{viewport:{width:375,height:553},hasTouch:true,isMobile:true}],['land',{viewport:{width:750,height:340},hasTouch:true,isMobile:true}],['desk',{viewport:{width:1280,height:760}}]]){const p=await mk(o);await p.goto(U);await p.evaluate(()=>localStorage.setItem('bs-cfg',JSON.stringify({size:innerWidth===375?20:10,scale:innerWidth===375})));await p.reload();await p.screenshot({path:D+nm+'0.png'});await p.click('#goLocal');if(nm!=='se')await p.click('#np [data-n="3"]');await p.click('#localGo');const k=nm==='se'?2:3;for(let i=0;i<k;i++){await p.click('#covB');if(!i)await p.screenshot({path:D+nm+'1.png'});await p.click('#act')}
  await p.click('#covB');await p.click('#weap [data-w=bomb]');await p.locator('#bFoe button').nth(44).click({force:true});await p.screenshot({path:D+nm+'2.png'});await p.click('#act');await p.waitForTimeout(300);await p.screenshot({path:D+nm+'3.png'});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}}
console.log(part,'errors',errs);await b.close();if(errs.length)process.exit(1)})().catch(e=>{console.error(e);process.exit(1)});
