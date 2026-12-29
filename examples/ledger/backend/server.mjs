import http from 'node:http';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const random=()=>randomBytes(24).toString('hex');
export function ledger(origin='http://127.0.0.1:4173'){
  const users=new Map(),tokens=new Map();
  return http.createServer(async(req,res)=>{
    const send=(code,obj)=>{
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(obj));
    };
    if(req.headers.origin&&req.headers.origin!==origin)return send(403,{error:'Origin refused'});
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods','GET, POST, DELETE, OPTIONS');
    if(req.method==='OPTIONS')return send(204,{});
    if(req.url==='/health')return send(200,{ok:true});
    try{
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>4096)return send(413,{error:'Too large'});chunks.push(chunk);}
      const body=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');
      if(!body||typeof body!=='object')throw new Error();
      if(['/signup','/login'].includes(req.url)&&req.method==='POST'){
        const {name,password}=body;
        if(typeof name!=='string'||!/^[a-zA-Z0-9_-]{2,30}$/.test(name)||typeof password!=='string'||password.length<10||password.length>100)
          return send(400,{error:'Use 2 to 30 letters or digits for your name and at least 10 characters for your password.'});
        if(req.url==='/signup'){
          if(users.has(name))return send(409,{error:'Name taken'});
          const salt=random();
          users.set(name,{salt,hash:scryptSync(password,salt,32),entries:[]});
        }
        const u=users.get(name);
        if(!u||!timingSafeEqual(u.hash,scryptSync(password,u.salt,32)))return send(401,{error:'Check your login'});
        const token=random();
        tokens.set(token,{u,until:Date.now()+3600000});
        return send(200,{token});
      }
      const key=req.headers.authorization?.match(/^Bearer ([\da-f]+)$/)?.[1];
      const session=tokens.get(key);
      if(!session||session.until<Date.now())return send(401,{error:'Sign in again'});
      const {entries}=session.u;
      if(req.method==='POST'&&req.url==='/logout'){tokens.delete(key);return send(200,{ok:true});}
      if(req.url==='/entries'&&req.method==='GET')return send(200,entries);
      if(req.url==='/entries'&&req.method==='POST'){
        const {label,cents,group}=body;
        if(typeof label!=='string'||!label.trim()||label.length>65||!Number.isSafeInteger(cents)||cents<=0||cents>100000000||!['Food','Travel','Home','Other'].includes(group))
          return send(400,{error:'Check the amount and description.'});
        const entry={label:label.trim(),cents,group,id:random(),date:new Date().toISOString()};
        entries.unshift(entry);
        return send(201,entry);
      }
      if(req.method==='DELETE'&&req.url.startsWith('/entries/')){
        const i=entries.findIndex(e=>e.id===req.url.slice(9));
        if(i>=0){entries.splice(i,1);return send(200,{ok:true});}
      }
      return send(404,{error:'Entry not found'});
    }catch{send(400,{error:'Invalid request'});}
  });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  ledger(process.env.FRONTEND_ORIGIN).listen(Number(process.env.PORT||4174),'127.0.0.1',()=>console.log('Ledger API listening on loopback.'));
}
