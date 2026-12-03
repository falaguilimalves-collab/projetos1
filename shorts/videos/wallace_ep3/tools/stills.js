// node stills.js lang w out_dir [k]  -> um PNG por frase
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [lang,w,out,k='0.6']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:600,height:900}});p.on('pageerror',e=>console.log('ERR',e.message,e.stack));p.on('console',m=>{if(m.type()=='error')console.log(m.text())});
await require('./serve.js')(p);await p.goto(`http://localhost:8765/index.html?lang=${lang}&w=${w}`);await p.waitForFunction('window.ready',null,{timeout:120000});
const only=process.env.ONLY?process.env.ONLY.split(',').map(Number):[...Array(+(process.env.N||24)).keys()];
for(const i of only){const f=await p.evaluate(([i,k])=>EP.phraseAt(i,k),[i,+k]);const t=Date.now();
const d=await p.evaluate(f=>grab(f),f);fs.writeFileSync(`${out}/s${String(i).padStart(2,'0')}.png`,Buffer.from(d.split(',')[1],'base64'));console.log(i,f,Date.now()-t,'ms');}
await b.close();})();
