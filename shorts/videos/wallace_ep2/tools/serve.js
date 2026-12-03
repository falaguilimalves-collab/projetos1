// serve web/ direto do disco via page.route (sem servidor HTTP)
const fs=require('fs'),path=require('path');const WEB=path.join(__dirname,'..','web');
const MT={'.js':'text/javascript','.html':'text/html','.json':'application/json','.png':'image/png'};
module.exports=async(p)=>p.route('http://localhost:8765/**',r=>{const f=path.join(WEB,decodeURIComponent(new URL(r.request().url()).pathname));
  if(!f.startsWith(WEB)||!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({status:200,contentType:MT[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});});
