import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('public demo instructions never link to the visitor machine', () => {
  for (const file of ['docs/index.html','docs/article.html','docs/LoopSail-Blog.md','README.md','docs/EXAMPLES.md']) {
    const source = readFileSync(new URL('../'+file,import.meta.url),'utf8');
    assert.doesNotMatch(source, /(?:href=["']|\]\()https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])/i, file);
    assert.match(source, /address printed by the server/i, file);
  }
});

test('homepage links and demo commands lead to the documented next step', () => {
  const page = readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
  for(const [,anchor] of page.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(page.includes('id="'+anchor+'"'),anchor);
  }
  for(const [recipe,folder] of [['ledger','pocket'],['queue','tickets'],['hours','week']]) {
    assert.ok(page.replaceAll('\r','').includes('loopsail create '+recipe+' '+folder+'\ncd '+folder+'\n'));
  }
  for(const command of ['loopsail next','loopsail approve','loopsail check','loopsail verify','/loopsail start','$loopsail start','/loopsail approve']) {
    assert.ok(page.includes('<code>'+command+'</code>'), command);
  }
  for(const file of ['index.html','article.html']) {
    const html=readFileSync(new URL('../docs/'+file,import.meta.url),'utf8');
    assert.ok(html.includes('href="https://github.com/Ali623/loopsail/releases"'));
  }
});
