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
