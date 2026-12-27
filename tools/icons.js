const {chromium}=require('/opt/node-tools/node_modules/playwright'),fs=require('fs');
(async()=>{const b=await chromium.launch(),svg=fs.readFileSync('icon.svg','utf8');
for(const n of[180,192,512]){const p=await b.newPage({viewport:{width:n,height:n}});await p.setContent(`<style>body{margin:0}svg{width:${n}px;height:${n}px;display:block}</style>`+svg);await p.screenshot({path:`app/icons/icon-${n}.png`})}
await b.close()})()
