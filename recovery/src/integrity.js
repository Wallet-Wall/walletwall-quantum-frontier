// The integrity comparison, reused from the sibling exhibits rather than rewritten: compareDigests is copied from
// exposure/src/integrity.js in this repository, which took it from the Living Exhibit. Agreement shows that the data this
// page carries hashes to the digest embedded in this page, and nothing more.
var HEX512 = /^[0-9a-f]{128}$/;
/* Byte-by-byte comparison of two SHA-512 digests in lower-case hex. Agreement means all 64 bytes are equal. */
export function compareDigests(recordHex, computedHex) {
  if (!HEX512.test(String(recordHex)) || !HEX512.test(String(computedHex))) throw new RangeError('a SHA-512 digest is 128 lower-case hex characters');
  var bytes = [], equal = 0;
  for (var i = 0; i < 64; i++) {
    var r = recordHex.substr(i * 2, 2), c = computedHex.substr(i * 2, 2);
    if (r === c) equal++;
    bytes.push({ record: r, computed: c, equal: r === c });
  }
  return { bytes: bytes, equal: equal, agree: equal === 64 };
}
export const VERDICT = {
  agree: 'The two agree: 64 of 64 bytes. The data this page carries hashes to the digest embedded in this page. Both travel in the same file, so this shows agreement with that embedded digest and nothing more: not who built the page, not that it is the latest version, not that the research is correct. For an independent check, compare the digest with recovery-data.json in the SHA512SUMS of a copy you trust.',
  differ: (n) => 'The two differ in ' + (64 - n) + ' of 64 bytes. The data this page carries does not hash to the digest embedded in this page; do not rely on what it shows.',
  unavailable: 'This browser did not compute the digest here, so nothing was compared. The embedded digest can be checked with sha512sum on recovery-data.json.'
};
