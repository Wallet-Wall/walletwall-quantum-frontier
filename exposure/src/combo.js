/* The Living Exhibit's select-only combobox logic, reused (owner brief 3: "the Living Exhibit's established
   selector"). comboReduce and comboType are copied verbatim from walletwall-quantum-lab explore/src/app.js lines
   59-86 at main 765677ce (MIT, (c) 2026 WalletWall); only the module wrapper differs. */

/* The select-only combobox: what a key does to { open, sel, act, count }. `commit` means the active option
   becomes the selection; `handled` means the key's default action is to be prevented. */
export function comboReduce(s, k) {
  var key = k.key, last = s.count - 1;
  var st = function (open, sel, act) { return { open: open, sel: sel, act: act, count: s.count }; };
  var res = function (state, commit, handled) { return { state: state, commit: commit, handled: handled }; };
  if (!s.open) {
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') return res(st(true, s.sel, s.sel), false, true);
    if (key === 'Home') return res(st(true, s.sel, 0), false, true);
    if (key === 'End') return res(st(true, s.sel, last), false, true);
    return res(s, false, false);
  }
  if (key === 'ArrowDown') return res(st(true, s.sel, Math.min(last, s.act + 1)), false, true);
  if (key === 'ArrowUp') return k.altKey ? res(st(false, s.act, s.act), true, true) : res(st(true, s.sel, Math.max(0, s.act - 1)), false, true);
  if (key === 'Home') return res(st(true, s.sel, 0), false, true);
  if (key === 'End') return res(st(true, s.sel, last), false, true);
  if (key === 'Enter' || key === ' ') return res(st(false, s.act, s.act), true, true);
  if (key === 'Escape') return res(st(false, s.sel, s.sel), false, true);
  if (key === 'Tab') return res(st(false, s.act, s.act), true, false);
  return res(s, false, false);
}

/* Type-ahead: the first option whose name starts with what was typed, or -1. */
export function comboType(names, typed) {
  var t = String(typed).toLowerCase();
  for (var i = 0; i < names.length; i++) if (names[i].toLowerCase().indexOf(t) === 0) return i;
  return -1;
}
