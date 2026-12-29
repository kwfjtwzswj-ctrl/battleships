// stand-in for Supabase's REST functions plus a static file server, for local testing only
const http=require('http'),{execFile}=require('child_process'),fs=require('fs'),path=require('path');
const T={create:['uuid','jsonb'],join:['text','uuid','jsonb'],state:['text','uuid','bigint'],save:['text','uuid','jsonb','jsonb']};
const P={create:['p_key','p_data'],join:['p_code','p_key','p_data'],state:['p_code','p_key','p_version'],save:['p_code','p_key','p_data','p_fleet']};
const q=v=>v==null?'null':"'"+(typeof v==='object'?JSON.stringify(v):String(v)).replace(/'/g,"''")+"'";
global.down=false;
http.createServer((rq,rs)=>{const u=new URL(rq.url,'http://x');let m;
 if(u.pathname==='/__down'){down=u.search==='?1';return rs.end('ok')}
 if(m=u.pathname.match(/^\/rest\/v1\/rpc\/battleships_(\w+)$/)){let b='';rq.on('data',c=>b+=c).on('end',()=>{if(down){rs.writeHead(503);return rs.end()}
  const a=JSON.parse(b),f=m[1],args=P[f].filter(k=>k in a).map(k=>`${k}=>${q(a[k])}::${T[f][P[f].indexOf(k)]}`);
  const sql=`select to_json(public.battleships_${f}(${args}))`;
  const c=execFile('psql',['-h','127.0.0.1','-p','5499','-U','anon','postgres','-qAt','-v','ON_ERROR_STOP=1','-f','-'],{maxBuffer:1e8},(e,o,er)=>{if(e){console.log(er);rs.writeHead(400);return rs.end(er)}rs.writeHead(200,{'content-type':'application/json'});rs.end(f==='save'?'':o.trim()||'null')});c.stdin.end(sql+';')});return}
 const f=path.join(__dirname,'../app',u.pathname.replace('/battleships/','/').replace(/\/$/,'/index.html'));
 fs.readFile(f,(e,d)=>{if(e){rs.writeHead(404);return rs.end()}rs.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'}[path.extname(f)]||'application/octet-stream'});rs.end(d)})
}).listen(8099);
