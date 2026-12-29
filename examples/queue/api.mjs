import http from 'node:http';
import {pathToFileURL} from 'node:url';
export function createQueue(){
  const tasks=new Map();
  let next=1;
  return http.createServer(async(req,res)=>{
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
    if(req.url==='/tasks'&&req.method==='GET')return send(200,[...tasks.values()]);
    if(req.url==='/tasks'&&req.method==='POST'){
      try{
        const pieces=[];let size=0;
        for await(const piece of req){size+=piece.length;if(size>2000)return send(413,{error:'large request'});pieces.push(piece);}
        const {title}=JSON.parse(Buffer.concat(pieces).toString('utf8'));
        if(typeof title!=='string'||!title.trim()||title.length>100)return send(400,{error:'title required'});
        const task={id:next++,title:title.trim(),done:false};
        tasks.set(task.id,task);return send(201,task);
      }catch{return send(400,{error:'invalid JSON'});}
    }
    const match=/^\/tasks\/(\d+)\/finish$/.exec(req.url);
    if(match&&req.method==='POST'&&tasks.has(+match[1])){
      const task=tasks.get(+match[1]);task.done=true;return send(200,task);
    }
    return send(404,{error:'missing task or route'});
  });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  createQueue().listen(4180,'127.0.0.1',()=>console.log('http://127.0.0.1:4180/tasks'));
