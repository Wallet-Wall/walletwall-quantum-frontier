/* The integrity comparison, reused from the Living Exhibit rather than rewritten: compareDigests is copied
   verbatim from walletwall-quantum-lab explore/src/app.js lines 31-42 at main 765677ce (blob bc231fd9). Only the
   module wrapper differs. The words of each result travel in the bundle (verdict); they follow the exhibit's,
   with this page's file name. */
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
