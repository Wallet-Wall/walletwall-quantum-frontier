// Reused components: they behave as their originals, and they ARE their originals. The recorded hashes below were
// computed from the originals' own git objects (the Living Exhibit at walletwall-quantum-lab main 765677ce; the
// WalletWall website's record-crypto.js blob 3d611ac6, for its body below the rewritten header, D-7), so a change to
// any reused text fails here, in CI, without access to either source repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { compareDigests } from '../src/integrity.js';

const sha512 = (s) => createHash('sha512').update(s).digest('hex');
const here = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
/** A function's text from its first line to its closing brace, each line trimmed and any `export ` dropped. */
function body(text, start) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.includes(start));
  const out = [];
  for (let j = i, depth = 0; j < lines.length; j += 1) {
    out.push(lines[j].trim().replace(/^export /, ''));
    depth += (lines[j].match(/\{/g) || []).length - (lines[j].match(/\}/g) || []).length;
    if (depth === 0 && j > i) break;
  }
  return out.join('\n');
}
const RECORDED = {
  compareDigests: '48b7cbcedb8a7d7de7a2b27dc7ac907dd8e977abe16fccd462e8e15c44b67cb55736d3679c61fb41caaf6382ad6671d995f410b4f9464f780b7f6db2b726477c',
  jcs: '6efadb422b2247db216b9671bcf47c13ec65badfb88a4573e3db9c358b5aaf6aa04d895129832a9b1f07369954b09691887ffabd2828b0e58d305161e2ca18ca',
  comboReduce: '184799db2b9a25862d0667b3781cccbe8346aafe97d8db6b803442c5c5a79428a26ec9cb0fffee82b5b3a7ecab4fd0516f7f901e1e691b319c4fd6bdeb7ff4cf',
  comboType: '8e69d0c0061072839cc8beff24e8c5ffc0a7337782758460284d19dd07487bde56d539303558e179d07b77f3f0bc8a103b73d0c22668cc5f89be6968ccbaf210',
  sixMeanings: '59bec67acebaa6d78412fe0d4b5eca2750717111e465c0eae5ea35c4ecc4a1f9cb8a6bffd15b2d7a69a3e7d70142ae1a1e730ce802ebe69f56b53a397a337c19',
  recordCryptoBody: '184cfd79e1ddb14d94234b89a7cea48c2608049989b0485bfd6203c687e2ce9857728cd427bad1c71a5c82c647d42e3db3aafb5a8f386d9ae2592589b2231799',
};

test('compareDigests: agreement, a counted difference, and refusal of malformed input', () => {
  const a = 'ab'.repeat(64);
  assert.deepEqual([compareDigests(a, a).agree, compareDigests(a, a).equal], [true, 64]);
  const b = `cd${'ab'.repeat(63)}`;
  assert.deepEqual([compareDigests(a, b).agree, compareDigests(a, b).equal], [false, 63]);
  assert.throws(() => compareDigests(a, 'AB'.repeat(64)));
  assert.throws(() => compareDigests(a, 'ab'.repeat(63)));
});

test('compareDigests, jcs() and the combobox logic are the Living Exhibit\'s, unchanged', () => {
  assert.equal(sha512(body(here('../src/integrity.js'), 'function compareDigests')), RECORDED.compareDigests);
  assert.equal(sha512(body(here('../tools/build.mjs'), 'function jcs(')), RECORDED.jcs);
  assert.equal(sha512(body(here('../src/combo.js'), 'function comboReduce')), RECORDED.comboReduce);
  assert.equal(sha512(body(here('../src/combo.js'), 'function comboType')), RECORDED.comboType);
});

test('the six kinds\' meanings are quoted verbatim from the Living Exhibit', () => {
  const meanings = [...here('../tools/build.mjs').matchAll(/meaning: '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]);
  assert.equal(meanings.length, 6);
  assert.equal(sha512(meanings.join('\n')), RECORDED.sixMeanings);
});

test('D-7: record-crypto.js below its rewritten header is byte-identical to the approved original', () => {
  const lines = here('../src/record-crypto.js').split('\n');
  const end = lines.findIndex((l) => l === ' */');
  assert.ok(end > 0 && end < 20, 'one header comment');
  assert.equal(sha512(lines.slice(end + 1).join('\n')), RECORDED.recordCryptoBody);
  assert.doesNotMatch(lines.slice(0, end + 1).join('\n'), /living-record-specimen|record-crypto\.test|landing chunk/, 'no private file is named');
});

test('control: one changed character in a reused body is caught', () => {
  const changed = body(here('../src/integrity.js'), 'function compareDigests').replace('equal === 64', 'equal >= 64');
  assert.notEqual(sha512(changed), RECORDED.compareDigests);
});
