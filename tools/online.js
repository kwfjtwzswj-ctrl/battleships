/* ---------- online ---------- */
const API={url:'__URL__',key:'__KEY__'},ONLINE=!!API.url;
const err=t=>{$('onErr').textContent=t};
// this device's secret, which proves a seat is ours
let KEY=ls('bs-key');if(!KEY){KEY=crypto.randomUUID();ls('bs-key',KEY)}
async function rpc(fn,body){
  const r=await fetch(`${API.url}/rest/v1/rpc/battleships_${fn}`,{method:'POST',headers:{apikey:API.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Object.assign(new Error('server'),{status:r.status});
  const t=await r.text();return t?JSON.parse(t):null;
}
// other players' data is untrusted, so rebuild it with only the expected types
const int=(v,a,b)=>clamp(v,a,b,a),objOf=v=>v&&typeof v==='object'?v:{},listOf=v=>Array.isArray(v)?v:[];
function cleanCfg(c){c=objOf(c);const o={size:clamp(c.size,10,20,10),vis:['shared','hidden','spy'].includes(c.vis)?c.vis:'shared',hoard:Object.hasOwn(HOARD,c.hoard)?c.hoard:'none'};
  for(const[k,m]of[['torpedo',20],['bomb',20],['radar',20],['shields',5],['spy',10]])o[k]=int(c[k],0,m);
  for(const k of Object.values(CHK))o[k]=!!c[k];return o}
function cleanResult(r){r=objOf(r);const o={cells:{},sunk:listOf(r.sunk).map(s=>({name:String(objOf(s).name),kind:s&&s.kind==='fleet'?'fleet':'line',cells:listOf(objOf(s).cells).map(j=>int(j,0,399))})),boats:int(r.boats,0,400),hits:int(r.hits,0,400),lost:!!r.lost};
  for(const j in objOf(r.cells))if(/^\d{1,3}$/.test(j)&&+j<400)o.cells[j]=r.cells[j]===2?2:1;
  if(r.radar!=null)o.radar=int(r.radar,0,25);if(r.shield!=null)o.shield=int(r.shield,0,399);return o}
function cleanSeat(d,seat){d=objOf(d);const o={name:String(d.name||'Captain').slice(0,16),ready:!!d.ready,results:{},
    actions:listOf(d.actions).map(a=>{a=objOf(a);return{t:int(a.t,0,1e6),target:int(a.target,0,5),type:WEAP.some(w=>w[0]===a.type)?a.type:'shot',at:int(a.at,0,399)}})};
  for(const k in objOf(d.results))if(/^\d_\d{1,4}$/.test(k))o.results[k]=cleanResult(d.results[k]);
  if(seat===0){o.cfg=cleanCfg(d.cfg);o.started=!!d.started;o.players=listOf(d.players).map(p=>int(p,0,5))}
  return o}
const blankSeat=n=>({name:n,ready:false,actions:[],results:{}});
const myName=()=>{const n=$('myName').value.trim()||'Captain';ls('bs-name',n);return n};
const netErr=()=>err('Could not reach the game server. Check your connection and try again.');
$('create').onclick=async()=>{
  readCfg();const n=myName();err('Creating your game…');$('create').disabled=true;
  try{await enter(await rpc('create',{p_key:KEY,p_data:{...blankSeat(n),cfg:{...CFG},started:false,players:[]}}))}catch(e){netErr()}
  $('create').disabled=false;
};
$('join').onclick=async()=>{
  const code=$('joinCode').value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(code))return err('Enter the 4-letter game code.');
  const n=myName();err('Looking for the game…');$('join').disabled=true;
  try{const r=await rpc('join',{p_code:code,p_key:KEY,p_data:blankSeat(n)});
    if(r.error)err({missing:'No game found with that code.',started:'That game has already started.',full:'That game is full (6 captains).'}[r.error]);
    else await enter(code)}catch(e){netErr()}
  $('join').disabled=false;
};
$('invite').onclick=async()=>{
  const url=location.origin+location.pathname+'#game-'+S.code.toLowerCase(),b=$('invite');
  if(navigator.share){try{await navigator.share({title:'Battleships',text:`Join my Battleships game. The code is ${S.code}.`,url})}catch(e){}return}
  try{await navigator.clipboard.writeText(url);b.textContent='Link copied'}catch(e){b.textContent=url}
  setTimeout(()=>b.textContent='Share invite',3000);
};
async function enter(code){
  err('Connecting…');let st;
  try{st=await rpc('state',{p_code:code,p_key:KEY})}catch(e){return netErr()}
  if(!st){if(ls('bs-last')===code)ls('bs-last','');showSaved();return err('That game is no longer available.')}
  err('');ls('bs-last',code);history.replaceState(null,'','#game-'+code.toLowerCase());
  const f=st.fleet||{};
  S={mode:'online',code,seat:st.seat,name:'',ships:f.ships||[],horiz:true,ready:!!f.ready,seen:false,target:null,weapon:'shot'};
  O={s:[],fleetLoaded:true,version:0};MINE=null;applyState(st);startPolling();
}
function applyState(st){
  O.version=st.version;
  for(let s=0;s<6;s++){const d=st.seats[s];
    // only this device writes its own seat, so after the first read the local copy is the truth
    if(s===S.seat){if(!MINE&&d)MINE=cleanSeat(d,s);O.s[s]=MINE}else O.s[s]=d?cleanSeat(d,s):null}
  onSeats();
}
let pollT=0,pollRun=0;
const net=ok=>{$('net').hidden=ok};
function stopPolling(){clearTimeout(pollT);pollRun++;net(true)}
function startPolling(){stopPolling();const run=pollRun;
  const tick=async()=>{
    if(!document.hidden){try{const st=await rpc('state',{p_code:S.code,p_key:KEY,p_version:O.version});if(run!==pollRun)return;net(true);if(st)applyState(st)}catch(e){if(run!==pollRun)return;net(false)}}
    pollT=setTimeout(tick,2000)};
  pollT=setTimeout(tick,1500)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.mode==='online')startPolling()});
// saves go out one at a time, newest wins, and keep retrying until they arrive
const queued={};let sending=false;
function queueSave(code,obj,fleet){queued[code]={data:JSON.parse(JSON.stringify(obj)),fleet:fleet||(queued[code]||{}).fleet||null};send()}
async function send(){
  if(sending)return;sending=true;
  for(let code;code=Object.keys(queued)[0];){const q=queued[code];
    try{await rpc('save',{p_code:code,p_key:KEY,p_data:q.data,p_fleet:q.fleet});if(queued[code]===q)delete queued[code];net(true)}
    catch(e){if(e.status>=400&&e.status<500&&e.status!==429){delete queued[code];continue}net(false);await new Promise(r=>setTimeout(r,2000))}}
  sending=false;
}
