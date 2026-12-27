"""Turn the Claude artifact version (src.html) into the standalone web app (app/index.html)."""
import re, sys
src = open(sys.argv[1], encoding='utf-8').read()
url, key = (sys.argv[3:5] + ['', ''])[:2]
def sub(old, new, n=1):
    global src
    assert src.count(old) == n, (src.count(old), old[:90])
    src = src.replace(old, new)
def cut(a, b, new):  # replace from a up to (not including) b
    global src
    assert src.count(a) == 1, a
    i = src.index(a); j = src.index(b, i); src = src[:i] + new + src[j:]

# head
sub('content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover"')
src = re.sub(r'<meta name="claude:search"[^>]*>', '''<meta name="description" content="Hide your fleet and sink everyone else's. Battleships for two to six players, on one device or online.">
<meta name="theme-color" content="#4b5961" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#232d33" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Battleships">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="format-detection" content="telephone=no">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<link rel="icon" href="icons/icon-192.png">''', src)
src = re.sub(r'<link rel="preconnect".*\n<link href="https://fonts[^>]*>\n', '', src)
sub('<style>\n', '''<style>
@font-face{font-family:Saira;font-weight:400 700;font-display:swap;src:url(fonts/saira.woff2) format('woff2')}
@font-face{font-family:'Saira Stencil One';font-weight:400;font-display:swap;src:url(fonts/saira-stencil-one.woff2) format('woff2')}
''')
sub('</style></head>', '''header{padding:calc(18px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) 16px calc(16px + env(safe-area-inset-left))}
main{padding:20px calc(16px + env(safe-area-inset-right)) 20px calc(16px + env(safe-area-inset-left))}
footer{padding-bottom:calc(28px + env(safe-area-inset-bottom))}
button,.board{-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none}
#net{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#15212a;color:#fff;padding:10px 18px;border-radius:22px;font-weight:600;font-size:15px;z-index:7;white-space:nowrap}
#install{background:var(--card);border-radius:12px;padding:12px 16px;margin:0 0 20px;font-size:15px}
</style></head>''')

# page text and extra buttons
sub('    <div class="home">\n', '    <p id="install" hidden><b>Keep it on your Home Screen:</b> tap Share, then Add to Home Screen.</p>\n    <div class="home">\n')
sub('<button class="btn go" id="localGo">Start game</button>', '<button class="btn go" id="localGo">Start game</button><button class="btn" id="localRes" hidden>Resume saved game</button>')
sub('<button class="btn go" id="create">Create game</button>', '<button class="btn go" id="create">Create game</button><button class="btn" id="rejoin" hidden></button>')
sub('Friends open this same page, so share it with them from the Share menu as Editors. The game uses', 'Create a game, then share the invite link or the code with your friends. The game uses')
sub('autocomplete="off"></div><button class="btn" id="join">', 'autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false"></div><button class="btn" id="join">')
sub('id="startOnline" hidden>Start battle</button>', 'id="startOnline" hidden>Start battle</button><button class="btn" id="invite" hidden>Share invite</button>')
sub('<div class="cover" id="cover"', '<div id="net" role="status" hidden>Connection lost. Retrying…</div>\n<div class="cover" id="cover"')

# state
sub("let MINE=null,O={s:[],fleetLoaded:false},db=null,me=null,unsub=[],chain=Promise.resolve(),lastSaved='';",
    "let MINE=null,O={s:[],fleetLoaded:false};")
sub(".forEach((a,k)=>{const def=O.s[seats[a.target]];", ".forEach((a,k)=>{if(a.target>=seats.length)return;const def=O.s[seats[a.target]];")
sub("$('cover').classList.remove('on');showCfg();return}", "$('cover').classList.remove('on');showCfg();showSaved();return}")
sub("  $('startOnline').hidden=", "  $('invite').hidden=!(S.mode==='online'&&O.s[0]&&!O.s[0].started);\n  $('startOnline').hidden=")
sub("  cover(g);\n}", "  cover(g);keep(g);\n}")
sub("function goHome(){unsub.forEach(f=>f());unsub=[];MINE=null;", "function goHome(){stopPolling();MINE=null;")

# online play
cut("/* ---------- online ---------- */", "function mySeatCopy()", open(sys.argv[2], encoding='utf-8').read()
    .replace('__URL__', url).replace('__KEY__', key))
cut("function save(obj)", "function onSeats()", "function save(obj,fleet){MINE=obj;O.s[S.seat]=obj;queueSave(S.code,obj,fleet)}\n")
cut("async function onlineReady(){", "$('startOnline').onclick", """function onlineReady(){
  S.ready=true;const m=mySeatCopy();m.ready=true;save(m,{ships:S.ships,ready:true});render();
}
""")
cut("/* ---------- boot ---------- */", "}\n</script>", """/* ---------- saved games ---------- */
// a pass-and-play game survives the app being closed; an online one is rejoined by its code
function keep(g){
  if(S.mode==='local')ls('bs-local',g.phase==='over'?'':JSON.stringify(S));
  else if(S.mode==='online'&&g.phase==='over'&&ls('bs-last')===S.code)ls('bs-last','');
}
function savedLocal(){try{const d=JSON.parse(ls('bs-local')||'null');return d&&d.mode==='local'?d:null}catch(e){return null}}
function showSaved(){$('localRes').hidden=!savedLocal();const c=ls('bs-last');$('rejoin').hidden=!c||!ONLINE;$('rejoin').textContent='Rejoin '+c}
$('localRes').onclick=()=>{const d=savedLocal();if(!d)return;S=d;S.cover=true;render()};
$('rejoin').onclick=()=>enter(ls('bs-last'));

/* ---------- boot ---------- */
const hashCode=()=>((location.hash.match(/^#game-([a-z]{4})$/i)||[])[1]||'').toUpperCase();
const prefill=()=>{const h=hashCode();if(h)$('joinCode').value=h};
addEventListener('hashchange',()=>{if(S.mode==='home')prefill()});
$('myName').value=ls('bs-name')||'';showNames();prefill();
if(!ONLINE){for(const id of['create','join'])$(id).disabled=true;err('Online play is not switched on yet.')}
$('install').hidden=!(/iPhone|iPad|iPod/.test(navigator.userAgent)&&!navigator.standalone);
render();
if(ONLINE&&hashCode()&&hashCode()===ls('bs-last'))enter(hashCode());
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
""")
assert 'claude' not in src.lower(), 'artifact code left behind'
open(sys.argv[5] if len(sys.argv) > 5 else 'app/index.html', 'w', encoding='utf-8').write(src)
