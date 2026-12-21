import {createServer} from 'node:http';
import fs from 'node:fs';
import {ledger} from './backend/server.mjs';
ledger().listen(4174,'127.0.0.1');
createServer((req,res)=>{
  const files=new Map([['/',['index.html','text/html']],['/client.js',['client.js','text/javascript']],['/style.css',['style.css','text/css']]]);
  if(!files.has(req.url)){res.writeHead(404);res.end();return;}
  const [file,type]=files.get(req.url);
  res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Content-Security-Policy':"default-src 'self'; connect-src http://127.0.0.1:4174; frame-ancestors 'none'"});
  res.end(fs.readFileSync(new URL('./frontend/'+file,import.meta.url)));
}).listen(4173,'127.0.0.1',()=>console.log('Open http://127.0.0.1:4173 and create a disposable account.'));
