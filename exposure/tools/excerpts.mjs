// Read access to research/excerpts.json, the only source text the tests and the build need. Throws when a test asks
// for a line that was not excerpted, so a new dependency on source text cannot slip in unrecorded.
import { readFileSync } from 'node:fs';

const DOC = JSON.parse(readFileSync(new URL('../research/excerpts.json', import.meta.url), 'utf8'));
const byId = new Map(DOC.excerpts.map((e) => [e.key, e]));   // a JSON excerpt's key is id#pointer
const get = (id) => { const e = byId.get(id); if (!e) throw new Error(`no excerpt from ${id}`); return e; };
export function line(id, n) {
  const t = get(id).lines?.[String(n)];
  if (t === undefined) throw new Error(`${id}: line ${n} was not excerpted`);
  return t;
}
export const lines = (id, from, to) => Array.from({ length: to - from + 1 }, (_, i) => line(id, from + i)).join('\n');
export function json(id, pointer) { const e = get(`${id}#${pointer}`); if (!('json' in e)) throw new Error(`${id}: not a JSON excerpt`); return e.json; }
