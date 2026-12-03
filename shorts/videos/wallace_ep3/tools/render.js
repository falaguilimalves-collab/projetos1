// node render.js lang out.mp4 [from] [to]  -> vídeo sem áudio, 1080x1920, H.264 CRF 15 slow
const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const [lang,out,from='0',to]=process.argv.slice(2);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:600,height:900}});p.on('pageerror',e=>console.log('ERR',e.message));
await require('./serve.js')(p);await p.goto(`http://localhost:8765/index.html?lang=${lang}&w=1080`);await p.waitForFunction('window.ready',null,{timeout:120000});
const N=to?+to:await p.evaluate('NF');
const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-c:v','png','-framerate','30','-i','-','-c:v','libx264','-preset','slow','-crf','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',out],{stdio:['pipe','inherit','inherit']});
const t0=Date.now();
for(let f=+from;f<N;f++){const d=await p.evaluate(f=>grab(f),f);const buf=Buffer.from(d.split(',')[1],'base64');
 if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain',r));
 if(f%100==0) console.log(lang,f,'/',N,((Date.now()-t0)/1000/(f-from+1)).toFixed(2),'s/f');}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.log('done',out);})();
