import {createInterface} from 'node:readline/promises';
import {emitKeypressEvents, moveCursor, clearScreenDown} from 'node:readline';
import {ensure} from './util.mjs';

const {stdin:input, stdout:output} = process;
export const interactive = output.isTTY && process.env.TERM !== 'dumb';
const color = interactive && !Object.hasOwn(process.env,'NO_COLOR');
const paint = code => text => color ? '\x1b['+code+'m'+text+'\x1b[0m' : text;
export const accent = paint('1;95');
export const gold = paint('1;33');
export const good = paint('1;32');
export const bold = paint('1');

export function heading(title, step='') {
  return '\n  '+accent('LoopSail')+'  /  '+bold(title)+(step?'  '+gold(step):'');
}

export function selection(index, key, size) {
  if (key === 'up') return (index+size-1)%size;
  if (key === 'down') return (index+1)%size;
  if (/^[1-9]$/.test(key) && Number(key)<=size) return Number(key)-1;
  if (/^[0-9]$/.test(key)) return null;
  return index;
}

async function ask(question) {
  const rl=createInterface({input,output});
  const abort = new AbortController();
  rl.once('SIGINT',()=>abort.abort());
  try {
    return (await rl.question('  '+gold('>')+' '+question+' ',{signal:abort.signal})).trim();
  } catch (error) {
    if (error.name==='AbortError') return 'q';
    throw error;
  } finally { rl.close(); }
}

async function pick(question, items, reason='', back=false, initial=0) {
  console.log('\n  '+bold(question));
  if(reason) console.log('  '+reason);
  const controls = back ? 'b back   q save and quit' : 'q cancel';
  const labels=items.map(([,label],i)=> (i+1)+'. '+label+(i===0&&reason?'  (suggested)':''));
  if (!interactive || !input.setRawMode || output.rows < items.length+5 ||
      output.columns < Math.max(58,...labels.map(s=>s.length+6))) {
    labels.forEach(label=>console.log('    '+label));
    while(true) {
      const t=await ask('Number ['+(initial+1)+']   '+controls);
      if(t==='q') return null;
      if(back && t==='b') return 'back';
      const index=t===''?initial:Number(t)-1;
      if(items[index]) return items[index][0];
      console.log('  Choose a number from 1 to '+items.length+'.');
    }
  }

  console.log('  '+gold('\u2191 \u2193')+' or number   Enter select   '+controls);
  let index=initial;
  let invalid=false;
  function erase() {
    output.cursorTo(0);
    moveCursor(output,0,-labels.length);
    clearScreenDown(output);
  }
  function draw() {
    output.write(labels.map((label,i)=>!invalid && i===index?accent('  > '+label):'    '+label).join('\n')+'\n');
    if(invalid) output.write(gold('  Choose 1 to '+items.length+' or use the arrow keys.'));
  }
  emitKeypressEvents(input);
  const raw=input.isRaw;
  let listen;
  try {
    input.setRawMode(true);
    input.resume();
    draw();
    const choice=await new Promise(resolve=>{
      listen=(str,key={})=>{
        if((key.ctrl && key.name==='c') || key.name==='q') return resolve(null);
        if(back && (key.name==='b'||key.name==='escape')) return resolve('back');
        if(key.name==='return'||key.name==='enter') {
          if(!invalid) resolve(items[index][0]);
          return;
        }
        const name=key.name || str;
        if(!['up','down'].includes(name) && !/^[0-9]$/.test(name)) return;
        const next=selection(index,name,items.length);
        invalid=next===null;
        if(!invalid) index=next;
        erase();
        draw();
      };
      input.on('keypress',listen);
    });
    erase();
    if(choice!==null && choice!=='back') console.log('  '+good('\u2713')+' '+items[index][1]);
    return choice;
  } finally {
    if(listen) input.off('keypress',listen);
    input.setRawMode(Boolean(raw));
    input.pause();
  }
}

export async function dialog(fn) {
  ensure(input.isTTY && output.isTTY,'Interactive terminal needed. Supply --agent or use start "Goal" with flags.');
  return fn(ask,pick);
}
