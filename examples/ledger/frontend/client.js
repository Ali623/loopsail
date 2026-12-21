'use strict';
const api='http://127.0.0.1:4174';
const el=id=>document.getElementById(id);
let token='';
const eur=c=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(c/100);
async function request(path,method='GET',body){
  const res=await fetch(api+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const data=await res.json();
  if(!res.ok){
    if(res.status===401)show(false);
    throw new Error(data.error);
  }
  return data;
}
function show(on){
  el('gate').hidden=on;el('book').hidden=el('exit').hidden=!on;
  if(!on){token='';el('rows').replaceChildren();el('entry').reset();}
}
function action(fn){return async event=>{
  event.preventDefault();
  el('error').textContent='';
  try{await fn(event);}catch(e){el('error').textContent=e.message;}
};}
el('auth').onsubmit=action(async e=>{
  const result=await request('/'+e.submitter.value,'POST',Object.fromEntries(new FormData(el('auth'))));
  token=result.token;el('auth').reset();await refresh();show(true);
});
el('entry').onsubmit=action(async()=>{
  const {amount,label,group}=Object.fromEntries(new FormData(el('entry')));
  await request('/entries','POST',{label,group,cents:Math.round(Number(amount)*100)});
  el('entry').reset();await refresh();
});
el('exit').onclick=action(async()=>{await request('/logout','POST');show(false);});
async function refresh(){
  const rows=await request('/entries');
  el('total').textContent=eur(rows.reduce((n,r)=>n+r.cents,0));
  el('count').textContent=rows.length+' '+(rows.length===1?'purchase':'purchases');
  el('rows').textContent=rows.length?'':'No purchases yet. Add your first expense.';
  for(const entry of rows){
    const row=document.createElement('li');
    const label=document.createElement('span'),tag=document.createElement('small'),price=document.createElement('b'),del=document.createElement('button');
    label.textContent=entry.label;tag.textContent=entry.group+' · '+new Date(entry.date).toLocaleDateString();
    label.append(tag);price.textContent=eur(entry.cents);del.textContent='Remove';
    del.setAttribute('aria-label','Remove '+entry.label);
    del.onclick=action(async()=>{await request('/entries/'+entry.id,'DELETE');await refresh();});
    row.append(label,price,del);el('rows').append(row);
  }
}
