import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeUrl,assertClean,sha} from '../src/core.js';
test('same Instagram account normalizes across query, case and slash',()=>{
  assert.equal(normalizeUrl('https://Instagram.com/Imaginary.Creator?utm_source=test#bio'),'https://www.instagram.com/imaginary.creator/');
  assert.equal(normalizeUrl('https://www.instagram.com/imaginary.creator/'),'https://www.instagram.com/imaginary.creator/');
  assert.throws(()=>normalizeUrl('https://instagram.com/p/abc'));
});
test('upload refuses private text and produces stable batch hash',async()=>{
  assert.throws(()=>assertClean({reason:'contact: fictional@example.invalid'}));
  assert.throws(()=>assertClean({reason:'secret=sample'}));
  assert.equal(await sha([{handle:'imaginary'}]),await sha([{handle:'imaginary'}]));
});
