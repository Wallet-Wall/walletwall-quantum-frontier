// The Living Recovery's claims registry: everything the page says about the research, and where it comes from.
// tools/build.mjs checks each entry against the pinned Quantum Lab commit before a page is written.
//
//   figures   a displayed number or number word, with the sealed value it is formatted from. class: a kind of evidence, or
//             setting for a value set before a run; the build checks it against where the value comes from
//   quotes    an exact sentence at file:line (a range "a-b" is joined by single spaces)
//   acts      the six acts on the wall, what each needs, where each vault accepted it, the refused calls that show it, and
//             what each vault's own study says of it
//   rules     what the documents say of moments nobody tried; never a doorway's answer, and always shown as a rule
//   moments   the eight scenarios; each beat is one absolute state of the wall, and says which doorways
//             it expects open, refused or not measured. The build compares that with the matrix derived from the
//             sealed records (tools/derive.mjs) and refuses to build when they differ.
//   cases     calls from other vaults of the second study that mark the limits of the way out
//
// Copy may hold {{figure-id}} tokens. Digits may not be typed into copy: the build refuses them, except in the names
// key N, verifier N, day 0, and in identifiers such as ML-DSA-65. All values are strings (no JSON numbers).

const meta = {
  repository: 'Wallet-Wall/walletwall-quantum-lab',
  commit: '9561c7e49a141c39e483ad863e36af6518926c44',
  note: 'Public main at the merge of walletwall-quantum-lab#34; it contains #28, #29 and #32.'
};

// The six kinds and their meanings are the Living Exhibit's, word for word; "here" says how this page uses each.
const classes = [
  { id: 'measured', word: 'measured', meaning: 'Measured by the lab: on a local simulated EVM, on one host, or by running test batteries. It describes that setup, not a deployed system.', here: 'Here: what two experimental contracts answered to each scripted call.' },
  { id: 'simulated', word: 'simulated', meaning: 'A classical computer simulating small quantum circuits: the lab\'s sealed Qiskit Aer runs, or exact arithmetic in your browser. Not quantum hardware.', here: 'Not used on this page: nothing here simulates a quantum computer.' },
  { id: 'published', word: 'published', meaning: 'Taken as published from a standard, a draft standard or a paper: normative tables, published estimates, algorithmic upper bounds.', here: 'Not used on this page: the signature schemes are named, and nothing is claimed about them.' },
  { id: 'derived', word: 'derived', meaning: 'Arithmetic by the lab on published or measured figures. It is as good as its inputs.', here: 'Here: sorting the calls into situations, turning seconds into days, comparing balances before and after. This page did that arithmetic, on the lab\'s sealed figures.' },
  { id: 'conditional', word: 'conditional', meaning: 'Holds only under stated assumptions: a resource model\'s output, a depth limit, or a rule change that is proposed or scheduled but not in force.', here: 'Here: the lost key. It is a premise of this page; the studies script who signs, not why.' },
  { id: 'unresolved', word: 'open', meaning: 'An unresolved research question. No figure is claimed.', here: 'Here: every dashed doorway, even where a rule is written under it, and the decisions that belong to the Vault\'s owner. Not measured means that the studies cited here have no call for that moment that was properly made, or sent again with nothing in it out of date, in a vault with the same contract and settings. Not measured here means that they have one, made to another vault (research cutoff: {{cutoff}}). The moment includes whether a cancellation is left, and for Cancel how many were used. A doorway marked Open on the wall is something else: an act the lab saw accepted.' }
];

// The Living Exhibit's Latin subsets, by the SHA-512 of the decoded bytes. SIL Open Font License 1.1 (texts in fonts/).
const fonts = [
  { family: 'Sora', file: 'sora-latin-wght.woff2.b64', weight: '100 800', sha512: '5b62778ffd0054b895ddb493ff46f760f96d0dcbc6e171466ea5497c02ce02c7a12238ebde1e73c7e95530634a0eab7fe1c4f1ca9d24f6f54cf6a9e9d9bab9f2' },
  { family: 'Manrope', file: 'manrope-latin-wght.woff2.b64', weight: '200 800', sha512: '5537c005cd8f321f26fe67f6292b3ec14e88ff4b2365311628dbbe4753e01e568f6881b9f2e7d71e8e6b2c261ed25f372829dd28f89f865ce574b4e1fec29614' },
  { family: 'IBM Plex Mono', file: 'ibm-plex-mono-latin-400.woff2.b64', weight: '400', sha512: 'd5b9ed102916ebc2e1ddfe322a5dee1302329de23c0c7895639106766a52906b8ec2b9bf3ac7884dbdce6166e27d315808128d35d9609e45841e3c8c2818031a' },
  { family: 'IBM Plex Mono', file: 'ibm-plex-mono-latin-500.woff2.b64', weight: '500 600', sha512: '8e5f116c757f033e001d1622798ef0e689d860b6e4102c6d760398ebe653c6ec257bdcee0d8ec1ca7cf5663269ae36b79f8d44b5a0a81298c816ac5ed9a020ed' }
];

const S03 = 'research/GEN2-STATEFUL-CONFORMANCE-03.md';
const V02 = 'research/GEN2-VERIFIER-CONFORMANCE-02.md';
const REV = 'research/GEN2-DOCUMENTATION-REVIEW-01.md';
const R04 = 'research/GEN2-RECOVERY-CONFORMANCE-04.md';
const S03R = 'research/gen2-stateful-conformance-03-results.md', V02R = 'research/gen2-verifier-conformance-02-results.md', R04R = 'research/gen2-recovery-conformance-04-results.md';

// The four merged pull requests this page rests on. head: the last commit of the pull request; landed: where it reached
// the Lab's main. record: the study; results: the tables generated from its sealed records.
const studies = [
  { id: 'S03', pr: '28', title: 'Gen-2 stateful conformance 03', record: S03, results: S03R, dir: 'evidence/gen2-stateful-conformance-03',
    head: 'fb17ced4960ef1d6756cfc3843aced9ca858da49', landed: 'fab454e035379f29292d403e7fe72d5a41e6f129', vault: '0d4f53364e200eafa970dacf07418bf1f9ab1d23',
    gives: 'The first prototype: a delayed recovery under a verifier the vault keeps.' },
  { id: 'V02', pr: '29', title: 'Gen-2 verifier conformance 02', record: V02, results: V02R, dir: 'evidence/gen2-verifier-conformance-02',
    head: 'c2a39fbbbcc2937194e2b9573dcc01e0b266e0bf', landed: '36deb2e6c1dc7357202bb16a160a7c754373f712', vault: '24ec370dcb5476d4b91914c40389cc17166a779a',
    gives: 'The second prototype: a recovery that can also replace a verifier that does not answer.' },
  { id: 'REV', pr: '32', title: 'Gen-2 documentation review 01', record: REV, results: '', dir: '',
    head: '7265f53ee45d7667c40e1388f9987859215ffa27', landed: 'dc12b82a8af9678d3f873fcb255c2aa91e807dab', vault: 'abe413870b9d1dc3df5f42ef4332b0188a222a3a',
    gives: 'What the Vault\'s corrected documents now say, set against the two studies, and what was unmeasured when it was written.' },
  { id: 'R04', pr: '34', title: 'Gen-2 recovery conformance 04', record: R04, results: R04R, dir: 'evidence/gen2-recovery-conformance-04',
    head: 'f8997f5b0903cd0966821bf9553587dcebcf81f1', landed: '9561c7e49a141c39e483ad863e36af6518926c44', vault: 'bd930014c24757731b08d77d62d16adc765432b6',
    gives: 'Later runs of both prototypes in other vaults. They decide no doorway and no scene here, and are listed apart.' }
];

// The two vaults on the wall: one run each. replaces: whether guardians can also name a new verifier. plan, world, lock: the
// files of the study's sealed package that hold the scripted calls, what was recorded, and the code the vault was built from.
const vaults = [
  { id: 'A', study: 'S03', closure: 'recovery', plan: 'inputs/plan.json', world: 'records/world.json', lock: 'inputs/g2s03-vault.lock.json', order: 'First prototype', name: 'Delayed recovery', replaces: false, silence: false,
    line: 'It keeps the verifier it was born with, so the wall has no doorway for a new one.' },
  { id: 'B', study: 'V02', closure: 'ra', plan: 'inputs/plan.json', world: 'records/world.json', lock: 'inputs/g2v02-vault.lock.json', order: 'Second prototype', name: 'Verifier-independent recovery', replaces: true, silence: true,
    line: 'It can name a new verifier together with a new key. The lab saw that refused while the one in place answered.' }
];

// The vaults of a later study, each set beside the one on the wall with the same contract. Their calls never open or shut a
// doorway and stand in no scene: each run stays its own. Where a properly made call meets a moment that the wall leaves dashed,
// it is named there with its study, its vault and its second. shown: the vault has the wall's settings. The others allow no
// cancellation, which is another rule, so their calls are left out and only counted. The build proves both, reads every vault
// of the study's plans, and refuses a call that contradicts a doorway or a rule.
const DELAYED = { plan: 'inputs/plan-delayed-counted.json', world: 'records/delayed-counted/world.json', lock: 'inputs/g2r04-delayed-vault.lock.json' };
const VERIFIER = { plan: 'inputs/plan-verifier.json', world: 'records/verifier/world.json', lock: 'inputs/g2r04-verifier-vault.lock.json' };
const later = { study: 'R04', vaults: [
  { id: 'dc', of: 'A', shown: true, ...DELAYED },
  { id: 'vc', of: 'B', shown: true, ...VERIFIER },
  { id: 've', of: 'B', shown: true, ...VERIFIER },
  { id: 'dz', of: 'A', shown: false, ...DELAYED, plan: 'inputs/plan-delayed-zero.json', world: 'records/delayed-zero/world.json' },
  { id: 'vz', of: 'B', shown: false, ...VERIFIER }
] };

// ---------------------------------------------------------------- figures
const LOCAL = 'A test setting on a local simulated chain. It is admitted nowhere and describes no deployed vault.';
const figures = [
  { id: 'cutoff', display: 'December 23, 2026', class: 'derived', labLabel: 'Derived', meaning: 'The research cutoff: the day, in UTC, on which the research commit behind this page was made. "Not measured" speaks of the studies cited here, up to that day.', caveat: 'What the lab has published since is not on this page.', source: { commit: 'committer', form: 'date' } },
  { id: 'delay-w', display: 'seven', class: 'setting', labLabel: 'input (experimental parameter)', meaning: 'Days between a recorded request and the first second it can be carried out, in both prototypes.', caveat: LOCAL, source: { parameter: 'recoveryDelay', form: 'dayword' } },
  { id: 'day-open', display: '7', class: 'setting', labLabel: 'input (experimental parameter)', meaning: 'The day the wait is over, counted from the request.', caveat: LOCAL, source: { parameter: 'recoveryDelay', form: 'days' } },
  { id: 'window-w', display: 'fourteen', class: 'setting', labLabel: 'input (experimental parameter)', meaning: 'Days the new key has to take over once the wait is over, by the rules of both prototypes.', caveat: LOCAL, source: { parameter: 'recoveryExpiry', form: 'dayword' } },
  { id: 'day-close', display: '21', class: 'derived', labLabel: 'Derived', meaning: 'The day the request runs out, counted from the request: the wait plus the window.', caveat: LOCAL, source: { sum: ['recoveryDelay', 'recoveryExpiry'], form: 'days' } },
  { id: 'limit-w', display: 'two', class: 'setting', labLabel: 'input (experimental parameter)', meaning: 'Cancellations the holder has until the next takeover, in both prototypes.', caveat: LOCAL, source: { parameter: 'challengeLimit', form: 'word' } },
  { id: 'mint', display: '1,000,000,000', class: 'setting', labLabel: 'input', meaning: 'Units of a mock asset each vault held at birth.', caveat: 'A made-up asset on a local simulated chain.', source: { mint: true, form: 'int' } },
  { id: 'unit', display: '1,000', class: 'setting', labLabel: 'input', meaning: 'Units each scripted spend sent out.', caveat: 'A made-up asset on a local simulated chain.', source: { vault: 'B', call: 'b1', step: 'amount', form: 'int' } },
  { id: 'after-a', display: '999,999,000', class: 'measured', labLabel: 'Measured', meaning: 'Units in the first prototype\'s vault after its first recorded spend.', caveat: LOCAL, source: { vault: 'A', call: 'r16', after: 'assetBalance', form: 'int' } },
  { id: 'after-b', display: '999,999,000', class: 'measured', labLabel: 'Measured', meaning: 'Units in the second prototype\'s vault after its first spend.', caveat: LOCAL, source: { vault: 'B', call: 'b1', after: 'assetBalance', form: 'int' } },
  { id: 'after-b-takeover', display: '999,999,000', class: 'measured', labLabel: 'Measured', meaning: 'Units in the second prototype\'s vault after a takeover installed a new key and a new verifier.', caveat: LOCAL, source: { vault: 'B', call: 'b12', after: 'assetBalance', form: 'int' } },
  { id: 'after-b-next', display: '999,998,000', class: 'measured', labLabel: 'Measured', meaning: 'Units in the second prototype\'s vault after a takeover and the first spend by the new key.', caveat: LOCAL, source: { vault: 'B', call: 'b13', after: 'assetBalance', form: 'int' } },
  { id: 'takeovers', display: '18', class: 'derived', labLabel: 'Derived', meaning: 'Accepted takeovers in the first study\'s recovery vault and the second study\'s {{vaults-w}} recovery vaults. The recorded balance was the same before and after every one.', caveat: 'A count over the scripted calls only.', source: { effect: 'takeovers', form: 'int' } },
  { id: 'vaults-w', display: 'thirteen', class: 'derived', labLabel: 'Derived', meaning: 'Recovery vaults of the second study, all on the same contract, born with different settings and verifiers.', caveat: 'One of them, the main one, is on the wall.', source: { effect: 'vaults', form: 'word' } },
  { id: 'spends', display: '16', class: 'derived', labLabel: 'Derived', meaning: 'Accepted spends in the first study\'s recovery vault and the second study\'s {{vaults-w}} recovery vaults. Each lowered the recorded balance by the same amount; no accepted call raised it.', caveat: 'A count over the scripted calls only.', source: { effect: 'spends', form: 'int' } },
  { id: 'calls', display: '267', class: 'derived', labLabel: 'Derived', meaning: 'Scripted calls to the two vaults on the wall, apart from switching the test verifier on and off.', caveat: 'Finite, in one order.', source: { count: 'calls', form: 'int' } },
  { id: 'filled', display: '119', class: 'derived', labLabel: 'Derived', meaning: 'Properly made calls of the six acts to the two vaults on the wall. These alone decide what a doorway shows.', caveat: 'The other calls to them were changed on purpose, for example by leaving out a signature, or were earlier calls sent again, or were about who sits as a guardian.', source: { count: 'filled', form: 'int' } },
  { id: 'trials', display: '79', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{filled}} properly made calls of the six acts to the two vaults on the wall, those tried on a copy of the vault that was then thrown away.', caveat: 'The others moved the vault itself on.', source: { count: 'trials', form: 'int' } },
  { id: 'later-vaults-w', display: 'three', class: 'derived', labLabel: 'Derived', meaning: 'Vaults of the later study that match one on the wall: the same contract and the same settings.', caveat: 'Vaults of their own: none of their runs is on the wall.', source: { later: 'vaults', form: 'word' } },
  { id: 'later-made', display: '135', class: 'derived', labLabel: 'Derived', meaning: 'Properly made calls of the six acts in the {{later-vaults-w}} vaults of the later study that match one on the wall.', caveat: 'Finite, in the orders the lab scripted.', source: { later: 'made', form: 'int' } },
  { id: 'later-agree', display: '92', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{later-made}} properly made calls in the later study\'s vaults that match one on the wall, those that fall on a doorway the wall\'s own runs had measured. Every one had the same answer.', caveat: 'The same moment in another vault. It adds nothing to the doorway.', source: { later: 'agree', form: 'int' } },
  { id: 'later-new', display: '43', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{later-made}} properly made calls in the later study\'s vaults that match one on the wall, those that fall on a doorway the wall leaves dashed.', caveat: 'Each is named with its vault, and the doorway stays dashed.', source: { later: 'fresh', form: 'int' } },
  { id: 'later-at', display: '36', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{later-new}} properly made calls of the later study at dashed doorways, those made with no request, in the first minutes, or at a second where the wall has a stop.', caveat: 'A count over the scripted calls only.', source: { later: 'at', form: 'int' } },
  { id: 'later-off-w', display: 'seven', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{later-new}} properly made calls of the later study at dashed doorways, those made at a second between the stops of the wall.', caveat: 'Each keeps its own second and is folded into no stop.', source: { later: 'off', form: 'word' } },
  { id: 'later-trials', display: '40', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{later-new}} properly made calls of the later study at dashed doorways, those tried on a copy of the vault that was then thrown away.', caveat: 'The others moved the vault itself on.', source: { later: 'trials', form: 'int' } },
  { id: 'later-finer-w', display: 'two', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{later-new}} properly made calls of the later study at dashed doorways, those that meet a filled cell of the tables.', caveat: 'The tables tell neither how many cancellations were used nor how the last request ended. For these calls the wall does.', source: { later: 'finer', form: 'word' } },
  { id: 'later-again-w', display: 'nine', class: 'derived', labLabel: 'Derived', meaning: 'Repeats in the later study\'s vaults that match one on the wall: earlier calls of the six acts that the lab sent again, unchanged and with nothing in them out of date.', caveat: 'A call sent again is not counted as properly made.', source: { later: 'again', form: 'word' } },
  { id: 'later-again-agree-w', display: 'two', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{later-again-w}} repeats in the later study\'s vaults that match one on the wall, those that fall on a doorway the wall\'s own runs had measured. Every one had the same answer.', caveat: 'A repeat is an earlier call sent again. It adds nothing to the doorway.', source: { later: 'againAgree', form: 'word' } },
  { id: 'later-again-new-w', display: 'seven', class: 'derived', labLabel: 'Derived', meaning: 'Of the {{later-again-w}} repeats in the later study\'s vaults that match one on the wall, those that fall on a doorway the wall leaves dashed.', caveat: 'A repeat is an earlier call sent again. Each is named with its vault, and the doorway stays dashed.', source: { later: 'againNew', form: 'word' } },
  { id: 'later-out', display: '89', class: 'derived', labLabel: 'Derived', meaning: 'Properly made calls of the six acts in the vaults of the later study that allow no cancellation. This page leaves them out.', caveat: 'Allowing none is another setting than the wall\'s.', source: { later: 'out', form: 'int' } },
  { id: 'seats-w', display: 'three', class: 'setting', labLabel: 'input', meaning: 'Guardian seats each vault was born with, in both prototypes.', caveat: LOCAL, source: { seats: true, form: 'word' } },
  { id: 'quorum-w', display: 'two', class: 'derived', labLabel: 'Derived', meaning: 'Guardian seats that signed each guardians\' call the lab saw accepted, in both prototypes.', caveat: 'One seat named twice was refused.', source: { quorum: true, form: 'word' } }
];

// ---------------------------------------------------------------- quotes
const quotes = [
  { id: 'keeps', file: V02, line: '18-19', quote: 'The five Gen-2 studies before this one measured closures that are born over one verifier and keep it.' },
  { id: 'shape', file: V02, line: '67-69', quote: '**The verifier-independent recovery closure** is a delayed recovery (two guardian seats of three, each with both factors; a delay; a window; the credential\'s counted ECDSA-only cancellation; the guardians\' own withdrawal) with one more initiation.' },
  { id: 'tested', file: V02, line: '72-73', quote: 'the verifier in place must fail a known answer (one signature, by a key that holds no place, committed at birth by its hash)' },
  { id: 'trial', file: V02, line: '94-95', quote: 'A trial is made on a snapshot that is then discarded, and shows what the closure does with one input in one state.' },
  { id: 'incoming-checks', file: V02, line: '69-70', quote: 'That initiation names an incoming verifier beside the incoming credential, and the guardians\' ML-DSA-65 signatures are checked by the incoming verifier, because the one in place does not answer.' },
  { id: 'stops', file: V02, line: '201-202', quote: 'When the same verifier stopped answering, the credential\'s spend and an ordinary recovery were refused and the replacing initiation was accepted.' },
  { id: 'no-code', file: V02, line: '210-211', quote: 'A vault whose eligible set names nothing that works stayed shut: the working verifier was not eligible and the eligible code failed the known answers.' },
  { id: 'same', file: V02, line: '227', quote: 'After the request was recorded the vault reported the same credential, verifier and roster as before.' },
  { id: 'window', file: V02, line: '228-231', quote: 'Its execution was refused one second after the initiation and one second before the delay had passed, accepted in the first second after it and in the last second of the window, and refused in the second the window closes. It needed both factors of the incoming credential, checked by the verifier the request names.' },
  { id: 'cancel', file: V02, line: '233-234', quote: 'The credential\'s ECDSA-only cancellation was accepted while the verifier in place did not answer, counted and accounted in seconds; a third in one epoch was refused before its nonce was read.' },
  { id: 'withdrawal', file: V02, line: '236', quote: 'The guardians\' withdrawal was refused while the verifier in place did not answer.' },
  { id: 'expiry', file: V02, line: '236-237', quote: 'An expired request did not block the next: another initiation was refused in its last live second and accepted in the second it expired.' },
  { id: 'again', file: V02, line: '240-242', quote: 'In that state the credential spent again, the guardians\' withdrawal was accepted with the same parties and nonce that had been refused (and refused there when sent without its ML-DSA-65 signatures), and the credential\'s cancellation was accepted.' },
  { id: 'nobody', file: V02, line: '243-244', quote: 'Nobody having cancelled, the request executed at maturity and replaced a verifier that was answering.' },
  { id: 'count-spent', file: V02, line: '245-247', quote: 'Later on the same main line the verifier answered again with the credential\'s count spent: the credential\'s cancellation was then refused as `ChallengeExhausted`, the guardians\' withdrawal was accepted, and, nobody having withdrawn, the request executed.' },
  { id: 'one-call', file: V02, line: '250-251', quote: 'The eight of replacing requests changed the credential, its generation, the verifier, its generation and the retired set in the one call.' },
  { id: 'installed', file: V02, line: '255-256', quote: 'The installed credential spent under the installed verifier. A spend by the superseded credential was refused' },
  { id: 'named-again', file: V02, line: '263-265', quote: 'Last, the quorum recorded a recovery to the first credential, superseded two recoveries earlier; it proved possession, was installed again at credential generation 3, and spent.' },
  { id: 'hybrid', file: V02, line: '314', quote: 'Under the build under test, each of the six kinds of hybrid call sent without one was refused.' },
  { id: 'availability', file: V02, line: '329-331', quote: '**Availability is not correctness.** A verifier that did not answer stranded spending, replacement and the guardians\' withdrawal, which says nothing of its correctness. A verifier that answers can be wrong: accept-everything code in place passed the availability probe and let a spend through on ECDSA alone.' },
  { id: 'vouches', file: V02, line: '332-335', quote: '**On the replacing path the incoming verifier validates its own installation.** It checks the known answers, the guardians\' signatures and the incoming credential\'s proof. With the weak fixture named at birth, an initiation was accepted on the guardians\' ECDSA signatures alone, and the execution of a fully signed request on the incoming credential\'s ECDSA signature alone.' },
  { id: 'allowance', file: V02, line: '367', quote: 'with an allowance of 100,000 gas a replacing initiation was accepted under a verifier that answered a spend in the same state' },
  { id: 'not-shown', file: V02, line: '382-384', quote: 'It does not show that either closure is correct, that it refuses everything it should, that any eligible verifier is sound, or that any Generation-2 requirement is met. It is not end-to-end authorization assurance and not a review or an audit.' },
  { id: 'finite', file: V02, line: '388', quote: 'The calls are finite, in one order, with one delay, one window, one limit and two probe allowances.' },
  { id: 'outage', file: V02, line: '390-391', quote: 'An outage is modelled by a fixture that reverts' },
  { id: 'reviewed-29', file: V02, line: '433', quote: 'One independent review by an AI reviewer (not an audit), before anything was sealed.' },
  { id: 'status', file: V02, line: '5', quote: 'Nothing here is a production security claim, a selection or an admission.' },
  { id: 'simulated', file: V02, line: '418-419', quote: 'closures compiled here; a simulated EVM; gas that is not a fee; a commit that was the head of a draft pull request; a verifier its authors call unaudited research code.' },
  { id: 'status-28', file: S03, line: '5', quote: 'Nothing here is a production security claim, a selection or an admission.' },
  { id: 'simulated-28', file: S03, line: '286-287', quote: 'closures compiled here; a simulated EVM; gas that is not a fee; a commit that was the head of a draft pull request; a verifier its authors call unaudited research code.' },
  { id: 'reset', file: S03, line: '185-187', quote: 'Unchanged in every call repeated from the earlier study: the classical cancellation\'s signer, its boundaries, its count against the limit of 2, the count standing across a quorum\'s cancellation, a roster replacement and an expiry, and its reset at execution.' },
  { id: 'boundaries', file: S03, line: '199-200', quote: 'Every boundary the earlier studies measured was repeated with the same outcome: the eight deadline pairs, the first and last second of the execution window, and cancellation one second before and in the second of expiry.' },
  { id: 'parties', file: S03, line: '163-164', quote: 'An initiation to the credential in place or to a seated guardian was refused, as before.' },
  { id: 'not-shown-28', file: S03, line: '263-264', quote: 'It does not show that the change is right, that the revised closure refuses everything it should, or that any Generation-2 requirement is met.' },
  { id: 'reviewed-28', file: S03, line: '303', quote: 'One independent review by an AI reviewer (not an audit), before anything was sealed.' },
  { id: 'superseded', file: S03, line: '170-171', quote: 'Calls signed by parties holding no place were refused: a spend by the credential just superseded, and an initiation by a superseded roster.' },
  { id: 'rules-a', file: S03R, line: '325-327', quote: 'a request is executable from the second it becomes executable and no longer in the second it expires, and not when none is recorded; while a request has not expired another is not initiated; a request is cancelled by a quorum only while it has not expired.' },
  { id: 'expired-a', file: S03R, line: '486', quote: 'an initiation in the second the first request expires: an expired request blocks nothing' },
  { id: 'ways-a', file: S03R, line: '733', quote: 'One expired request answers three ways' },
  { id: 'answers-a', file: S03R, line: '757', quote: 'Answers `RecoveryExpired` to an execution and `NoRecovery` to either cancellation' },
  { id: 'no-second', file: V02R, line: '923', quote: 'while a request is live no second request of either kind is accepted' },
  { id: 'cannot-withdraw', file: V02R, line: '926', quote: 'The guardians cannot withdraw a request while the verifier in place is dead' },
  { id: 'while-pending', file: V02R, line: '902', quote: 'The verifier-independent recovery closure\'s README, in the row "The verifier answers again while a replacing request is pending", lists in one sentence that the credential spends again, that the guardians can withdraw the request' },
  { id: 'spends-again', file: REV, line: '174', quote: 'The credential spends again; the guardians can withdraw the request, which they could not while it was dead' },
  { id: 'second-request', file: REV, line: '174', quote: 'For as long as the request is live, a second initiation of either kind is refused as `RecoveryLive`, whether the verifier answers or not' },
  { id: 'after-request', file: REV, line: '174', quote: 'Once the request has been withdrawn or cancelled, or has expired, an otherwise valid replacing initiation is refused as `VerifierAvailable` while the verifier in place passes its known answer.' },
  { id: 'counted', file: REV, line: '205', quote: 'By the credential, classically, with the verifier dead or not, at most `challengeLimit` times in an epoch: with that count spent, or a limit of zero, its cancellation is refused as `ChallengeExhausted`.' },
  { id: 'stands', file: REV, line: '229', quote: 'A replacing request stands: it can be executed after its delay on the incoming credential\'s proof, which the incoming verifier checks, and expires if nobody executes it.' },
  { id: 'while-counted', file: REV, line: '229', quote: 'The credential\'s classical cancellation needs no verifier and still works, while its count for the epoch is not spent' },
  { id: 'expired-b', file: REV, line: '230', quote: 'An expired request blocks nothing; deadlines are inclusive and expiries exclusive' },
  { id: 'corrected', file: REV, line: '175', quote: 'Unless the guardians withdraw it, or the credential cancels it with a cancellation it still has, the request can be executed after its delay, on the incoming credential\'s proof, and that replaces a verifier that is answering.' },
  { id: 'n-1', file: REV, line: '293', quote: 'An ordinary initiation while a replacing request is live and the verifier answers again' },
  { id: 'n-2', file: REV, line: '294', quote: 'After the credential\'s cancellation, and at the second of an expiry, with the verifier answering.' },
  { id: 'admitted', file: REV, line: '518-519', quote: 'The Vault\'s recorded status of the Generation-2 closures, `GEN2_NOT_ADMITTED`, is not touched by anything here.' },
  { id: 'reviewed-32', file: REV, line: '535-536', quote: 'The review of section 14 was made by an AI reviewer, in two passes. It is not an audit, and the corrections made after its second pass were not read again by a reviewer.' },
  { id: 'later-same', file: R04, line: '47-48', quote: 'Both contracts are the same Git objects as at the pins of Gen-2 stateful conformance 03 and Gen-2 verifier conformance 02.' },
  { id: 'later-five', file: R04, line: '7', quote: 'Five vaults, two of the delayed recovery closure and three of the verifier-independent one, taken through 299 calls at set seconds on a local simulated EVM with synthetic keys.' },
  { id: 'unedited', file: R04, line: '36-37', quote: 'The review is not edited: it says what was on record when it was written.' },
  { id: 'guardians-first', file: R04, line: '162', quote: '`rotateGuardians` (delayed closure only)' },
  { id: 'status-34', file: R04, line: '5', quote: 'It is not a production claim and it admits nothing: no selection, no deployment, no change to any admission state.' },
  { id: 'finite-34', file: R04, line: '32', quote: 'These are statements about 299 calls in the orders scripted. No finite script shows a statement about every call.' },
  { id: 'reviewed-34', file: R04, line: '264-265', quote: 'One AI reviewer that had taken no part in the work read this record, the handoff, the generated tables and the edits to the project\'s index files, and then the corrected text once more. It is not an audit.' },
  { id: 'corrected-34', file: R04, line: '269', quote: 'The corrections of the second read were not read again.' },
  { id: 'owner', file: REV, line: '306', quote: 'All are the Vault owner\'s and all were already named by the Vault\'s own documents.' },
  { id: 'open-1', file: REV, line: '308', quote: 'whether a replacing request is tested again at execution' },
  { id: 'open-2', file: REV, line: '308-309', quote: 'whether a count is the right form of the classical cancellation bound' },
  { id: 'open-3', file: REV, line: '310', quote: 'whether the guardians should be able to withdraw a request while the verifier in place is dead' },
  { id: 'open-4', file: REV, line: '311-312', quote: 'the unsigned genesis, whose inputs include the probe allowance and the known answer, which nothing on chain checks' },
  { id: 'open-5', file: REV, line: '312-313', quote: 'whether the comment sentences of section 8 are corrected, which needs a revision with another code hash' },
  { id: 'open-6', file: REV, line: '313-314', quote: 'whether a superseded party may be appointed again' }
];

// ---------------------------------------------------------------- the six acts
// signs: the bricks on the lintel. by: whose key; checks: which verifier reads the newer signature.
// needs and checks hold for both vaults. when: ends the sentence "The lab saw it accepted", and names every moment it was
// accepted at. accepted: the same for each vault, as verifier and moment (no request, first minutes, opening, closing, run
// out). The build compares both with the seconds of the sealed calls, and refuses a call that fits none of these moments.
// tried: refused calls in which one required thing was missing or wrong.
// quotes: for each vault, sentences of its own study; the build refuses one from the other.
const acts = [
  { id: 'spend', party: 'holder', name: 'Spend', verb: 'spend',
    signs: [{ by: 'holder', kind: 'older' }, { by: 'holder', kind: 'newer', checks: 'in place' }],
    needs: 'Both signatures of the holder\'s key, the older kind and the newer kind.', checks: 'The verifier in place checks the newer one.',
    when: 'with no request, and in the first minutes of a wait, while the verifier in place answered.',
    accepted: { A: ['answers no request', 'answers first minutes'], B: ['answers no request', 'answers first minutes'] },
    tried: ['A:r3-superseded-credential-pq', 'A:r3-superseded-credential', 'B:b3-spend-while-unavailable'], quotes: { A: ['superseded'], B: ['installed'] } },
  { id: 'cancelRecovery', party: 'holder', name: 'Cancel', verb: 'cancel the request',
    signs: [{ by: 'holder', kind: 'older' }],
    needs: 'The holder\'s older signature alone.', checks: 'It carries no newer signature, so no verifier has to check it.',
    when: 'in the first minutes of a wait. In the first prototype, also in the first second of day {{day-open}} and in the last second before day {{day-close}}. In the second, also while the verifier was silent. In both, {{limit-w}} cancellations were accepted before a takeover, and a third was refused.',
    accepted: { A: ['answers first minutes', 'answers opening', 'answers closing'], B: ['answers first minutes', 'silent first minutes'] },
    tried: ['A:r6-classical-cancel-by-a-guardian', 'A:r6-classical-cancel-by-the-incoming-credential', 'B:b11-third-classical-cancellation'], quotes: { A: ['reset'], B: ['cancel', 'count-spent'] } },
  { id: 'cancelRecoveryByQuorum', party: 'guardians', name: 'Withdraw', verb: 'withdraw the request',
    signs: [{ by: 'guardian', kind: 'older' }, { by: 'guardian', kind: 'newer', checks: 'in place' }, { by: 'guardian', kind: 'older' }, { by: 'guardian', kind: 'newer', checks: 'in place' }],
    needs: 'Two guardians, each with both signatures.', checks: 'The verifier in place checks the newer ones.',
    when: 'in the first minutes of a wait, while the verifier in place answered. In the first prototype, also in the last second before day {{day-close}}.',
    accepted: { A: ['answers first minutes', 'answers closing'], B: ['answers first minutes'] },
    tried: ['A:r6-quorum-cancel-one-seat-twice', 'B:b4-quorum-withdrawal-classical-only', 'B:b3-quorum-withdrawal-while-unavailable'], quotes: { A: [], B: ['withdrawal'] } },
  { id: 'initiateRecovery', party: 'guardians', name: 'Name a new key', verb: 'name a new key',
    signs: [{ by: 'guardian', kind: 'older' }, { by: 'guardian', kind: 'newer', checks: 'in place' }, { by: 'guardian', kind: 'older' }, { by: 'guardian', kind: 'newer', checks: 'in place' }],
    needs: 'Two guardians, each with both signatures.', checks: 'The verifier in place checks the newer ones.',
    when: 'with no request, while the verifier in place answered. In the first prototype, also when a request had just run out.',
    accepted: { A: ['answers no request', 'answers run out'], B: ['answers no request'] },
    tried: ['A:r5-initiation-one-seat-twice', 'A:r5-initiation-one-guardian-for-two-seats', 'B:b1-ordinary-initiation-classical-only', 'B:b2-ordinary-initiation'], quotes: { A: ['parties'], B: ['hybrid', 'stops'] } },
  { id: 'initiateVerifierRecovery', party: 'guardians', name: 'Name a new key and verifier', verb: 'name a new key and verifier',
    signs: [{ by: 'guardian', kind: 'older' }, { by: 'guardian', kind: 'newer', checks: 'incoming' }, { by: 'guardian', kind: 'older' }, { by: 'guardian', kind: 'newer', checks: 'incoming' }],
    needs: 'Two guardians, each with both signatures.', checks: 'The new verifier checks the newer ones, not the one in place.',
    when: 'in the second prototype only, with no request or when one had just run out, while the verifier in place failed the vault\'s test.',
    accepted: { A: [], B: ['silent no request', 'silent run out'] },
    tried: ['B:b2-approvals-classical-only', 'B:b2-approvals-without-ecdsa', 'B:b2-approval-by-an-outsider', 'B:b1-replacing-initiation-while-the-verifier-answers'], quotes: { A: [], B: ['tested', 'incoming-checks', 'stops'] } },
  { id: 'executeRecovery', party: 'incoming', name: 'Take over', verb: 'take over',
    signs: [{ by: 'incoming', kind: 'older' }, { by: 'incoming', kind: 'newer', checks: 'incoming' }],
    needs: 'Both signatures of the new key.', checks: 'The verifier that will serve the new key checks the newer one.',
    when: 'once the wait was over, at both ends of the window: in the first seconds of day {{day-open}} and in the last second before day {{day-close}}.',
    accepted: { A: ['answers opening', 'answers closing'], B: ['answers opening', 'silent opening', 'silent closing'] },
    tried: ['B:b3-execution-classical-only', 'B:b3-execution-by-the-credential-in-place', 'B:b3-execution-ecdsa-by-another', 'B:b3-execution-one-second-early'], quotes: { A: ['boundaries'], B: ['window'] } }
];

// What the documents say of a properly made call, for the moments nobody tried. A rule never fills a doorway: there the
// page says "Not measured", and under it "The rules allow it" or "The rules refuse it" (or, where the key that could act
// is lost, that nobody holds it). Where no sentence on record states a rule for an act, the page adds nothing. A sentence
// that reports what was measured nearby is no rule: that a silent verifier stops a spend is on record only like that. Nor
// is one that defines the prototype: that the second has a delay and a window does not say when a request for a new key
// alone can be carried out there. when: the stages it covers and, where it matters, the verifier, the kind of request and
// the count. The build holds every rule against every call made within it, and refuses one that a call contradicts. It
// also refuses a rule that lets an act through on a newer signature that the silent verifier would have to check: no call
// was needed to know that nobody checks it.
const LIVE = ['waiting', 'open'];
const rules = [
  { vault: 'A', act: 'executeRecovery', when: { phases: ['open'] }, says: 'allowed', quotes: ['rules-a'] },
  { vault: 'A', act: 'executeRecovery', when: { phases: ['waiting', 'expired'] }, says: 'refused', quotes: ['rules-a'] },
  { vault: 'A', act: 'initiateRecovery', when: { phases: LIVE }, says: 'refused', quotes: ['rules-a'] },
  { vault: 'A', act: 'initiateRecovery', when: { phases: ['expired'] }, says: 'allowed', quotes: ['expired-a'] },
  { vault: 'A', act: 'cancelRecoveryByQuorum', when: { phases: LIVE }, says: 'allowed', quotes: ['rules-a'] },
  { vault: 'A', act: 'cancelRecoveryByQuorum', when: { phases: ['expired'] }, says: 'refused', quotes: ['rules-a'] },
  { vault: 'A', act: 'cancelRecovery', when: { phases: LIVE, count: 'left' }, says: 'allowed', quotes: ['counted'] },
  { vault: 'A', act: 'cancelRecovery', when: { phases: LIVE, count: 'spent' }, says: 'refused', quotes: ['counted'] },
  { vault: 'A', act: 'cancelRecovery', when: { phases: ['expired'] }, says: 'refused', quotes: ['ways-a', 'answers-a'] },
  { vault: 'B', act: 'executeRecovery', when: { phases: ['open'], kind: 'replacing', verifier: 'silent' }, says: 'allowed', quotes: ['stands'] },
  { vault: 'B', act: 'executeRecovery', when: { phases: ['open'], kind: 'replacing', verifier: 'answers' }, says: 'allowed', quotes: ['corrected'] },
  { vault: 'B', act: 'executeRecovery', when: { phases: ['waiting', 'expired'], kind: 'replacing' }, says: 'refused', quotes: ['stands', 'expired-b'] },
  { vault: 'B', act: 'initiateRecovery', when: { phases: LIVE }, says: 'refused', quotes: ['no-second', 'second-request'] },
  { vault: 'B', act: 'initiateRecovery', when: { phases: ['expired'], verifier: 'answers' }, says: 'allowed', quotes: ['expired-b'] },
  { vault: 'B', act: 'initiateVerifierRecovery', when: { phases: LIVE }, says: 'refused', quotes: ['no-second', 'second-request'] },
  { vault: 'B', act: 'initiateVerifierRecovery', when: { phases: ['none', 'expired'], verifier: 'answers' }, says: 'refused', quotes: ['after-request'] },
  { vault: 'B', act: 'initiateVerifierRecovery', when: { phases: ['expired'], verifier: 'silent' }, says: 'allowed', quotes: ['expired-b'] },
  { vault: 'B', act: 'cancelRecovery', when: { phases: LIVE, count: 'left' }, says: 'allowed', quotes: ['counted', 'while-counted'] },
  { vault: 'B', act: 'cancelRecovery', when: { phases: LIVE, count: 'spent' }, says: 'refused', quotes: ['counted'] },
  { vault: 'B', act: 'cancelRecoveryByQuorum', when: { phases: LIVE, verifier: 'answers', kind: 'replacing' }, says: 'allowed', quotes: ['while-pending', 'spends-again'] },
  { vault: 'B', act: 'cancelRecoveryByQuorum', when: { phases: [...LIVE, 'expired'], verifier: 'silent' }, says: 'refused', quotes: ['cannot-withdraw'] },
  { vault: 'B', act: 'spend', when: { phases: LIVE, verifier: 'answers', kind: 'replacing' }, says: 'allowed', quotes: ['while-pending', 'spends-again'] }
];

// What a sealed refusal means in plain words. short: under a doorway; long: when the doorway is chosen.
const reasons = [
  { id: 'NoRecovery', short: 'No live request.', long: 'No request is live, so there is nothing to act on.' },
  { id: 'TooEarly', short: 'Too early.', long: 'The wait is not over.' },
  { id: 'RecoveryExpired', short: 'The request has run out.', long: 'The window has closed and the request can no longer be carried out.' },
  { id: 'RecoveryLive', short: 'A request is already live.', long: 'Only one request can be live at a time.' },
  { id: 'ChallengeExhausted', short: 'Both cancellations are used.', long: 'The holder\'s cancellations are counted, and the count is used up.' },
  { id: 'PqRejected', short: 'The verifier is silent.', long: 'The newer signature needs the verifier in place, and it does not answer.' },
  { id: 'GuardianPqRejected(0)', short: 'The verifier is silent.', long: 'The guardians\' newer signatures need the verifier in place, and it does not answer.' },
  { id: 'VerifierAvailable', short: 'The verifier answers.', long: 'The verifier in place answers. This way out is meant for one that does not.' }
];

// ---------------------------------------------------------------- the eight moments
// state: verifier (answers | silent), request (null, or kind and seconds since it was recorded), used (cancellations),
// holder and named keys, the verifier in place, units spent (by which key), lost (premise: nobody holds the key).
// by: how this beat follows from the one before it; an act must have been open there, and the page's own state machine
// must arrive at exactly this state. "cut" starts a new scene. doors: what the copy relies on. derived: the copy compares
// recorded balances, which is this page's arithmetic.
const O = 'open', X = 'refused', N = 'unmeasured';
const doors = (spend, cancelRecovery, cancelRecoveryByQuorum, initiateRecovery, initiateVerifierRecovery, executeRecovery) =>
  ({ spend, cancelRecovery, cancelRecoveryByQuorum, initiateRecovery, ...(initiateVerifierRecovery === null ? {} : { initiateVerifierRecovery }), executeRecovery });
const OPEN_AT = '604800', CLOSE_AT = '1814400';
const st = (vault, verifier, request, more = {}) => ({ vault, verifier, request, used: '0', holder: '1', verifierNo: '1', spent: [], lost: false, ended: '', ...more });
const ordinary = (since) => ({ kind: 'ordinary', since });
const replacing = (since) => ({ kind: 'replacing', since });

const moments = [
  { id: 'ordinary', name: 'An ordinary day', scenario: 'Normal operation', beats: [
    { id: 'ordinary-1', cta: 'Start over', by: ['cut'], focus: 'spend',
      state: st('A', 'answers', null), doors: doors(O, X, X, O, null, X),
      answer: 'The holder can spend. The guardians can name a new key.',
      say: 'Nothing is wrong today. The holder spends with two signatures, one of an older kind and one of a newer kind. Two of the {{seats-w}} guardians could open a recovery even now: the lab saw that accepted too.',
      basis: ['A:r5-credential-spends', 'A:r1'], quotes: [] },
    { id: 'ordinary-2', cta: 'Spend once', by: ['spend'], focus: 'spend', derived: true,
      state: st('A', 'answers', null, { spent: ['1'] }), doors: doors(O, X, X, O, null, X),
      answer: 'The holder spent. That money is outside now.',
      say: 'The balance the lab recorded fell from {{mint}} to {{after-a}} units of a made-up asset. The sandstone brick outside the wall is that spend. Keep an eye on it: no call the lab made brings it back.',
      basis: ['A:r16'], quotes: [] }
  ] },
  { id: 'lost', name: 'The key is lost', scenario: 'A lost credential', beats: [
    { id: 'lost-1', cta: 'Lose the key', by: ['lose'], focus: 'initiateRecovery', premise: true,
      state: st('A', 'answers', null, { spent: ['1'], lost: true }), doors: doors(O, X, X, O, null, X),
      answer: 'Nobody holds the key. Two guardians can still name a new one.',
      say: 'Suppose key 1 is gone. That is this page\'s premise: the studies script who signs, not why. Nothing is sent to a vault when a key is lost, so nothing in it changes. The holder\'s doorway stands open with nobody to use it.',
      basis: ['A:r1'], quotes: [] },
    { id: 'lost-2', cta: 'Two guardians name key 2', by: ['initiateRecovery'], focus: 'cancelRecoveryByQuorum', premise: true,
      state: st('A', 'answers', ordinary('0'), { spent: ['1'], lost: true }), doors: doors(O, O, O, X, null, N),
      answer: 'The guardians named key 2. A wait of {{delay-w}} days begins.',
      say: 'Key 1 still holds the vault while the clock runs. In the first minutes the lab saw it spend and cancel, and saw two guardians withdraw. By the rules, key 2 has to wait. The brick on the row of days is the request: drag it.',
      basis: ['A:r1', 'A:r6-spend-in-the-second-of-its-deadline', 'A:r6-classical-cancel-in-the-second-of-its-deadline', 'A:r1-quorum-cancels'], quotes: ['rules-a'] },
    { id: 'lost-3', cta: 'Wait {{delay-w}} days', by: ['wait'], focus: 'executeRecovery', premise: true,
      state: st('A', 'answers', ordinary(OPEN_AT), { spent: ['1'], lost: true }), doors: doors(N, O, N, N, null, O),
      answer: 'Day {{day-open}}. The wait is over and key 2 can take over.',
      say: 'The lab tried the second before (refused) and the first second of day {{day-open}} (accepted). By the rules, key 2 then has {{window-w}} days. The lab tried the first seconds and the last second of them, not the days between.',
      basis: ['A:r1-one-second-early', 'A:r1-first-second', 'A:r1-last-second', 'A:r1-expired'], quotes: ['boundaries', 'rules-a'] },
    { id: 'lost-4', cta: 'Key 2 takes over', by: ['executeRecovery'], focus: 'spend', derived: true,
      state: st('A', 'answers', null, { spent: ['1'], holder: '2', ended: 'taken' }), doors: doors(O, X, X, O, null, X),
      answer: 'Key 2 holds the vault. What key 1 spent is still outside.',
      say: 'A spend signed by key 1 was refused after this. The takeover changed who can act. It moved no money: the recorded balance was the same before and after.',
      basis: ['A:r3', 'A:r3-superseded-credential', 'A:r5-credential-spends', 'A:r20'], quotes: ['superseded'] }
  ] },
  { id: 'silent', name: 'The verifier goes silent', scenario: 'A verifier becoming unavailable', beats: [
    { id: 'silent-1', cta: 'Go to the second prototype', by: ['cut'], focus: 'initiateVerifierRecovery',
      state: st('B', 'answers', null, { spent: ['1'] }), doors: doors(O, N, N, O, X, X),
      answer: 'A second prototype has one more doorway. It is shut now, because the verifier answers.',
      say: 'The newer signatures are checked by a separate piece of code, the verifier. In this vault the guardians can name a new key and a new verifier together. The lab saw that refused while the verifier in place answered.',
      basis: ['B:b1', 'B:b1-replacing-initiation-while-the-verifier-answers', 'B:b1-ordinary-initiation'], quotes: ['shape', 'keeps'] },
    { id: 'silent-2', cta: 'Silence the verifier', by: ['silence'], focus: 'initiateVerifierRecovery',
      state: st('B', 'silent', null, { spent: ['1'] }), doors: doors(X, N, N, X, O, X),
      answer: 'The holder cannot spend. Two guardians still have a way out.',
      say: 'Spending is refused, and so is naming a key alone: the silent verifier cannot check the newer signatures. One doorway opens because verifier 1 fails a test by the vault. There the guardians name a new verifier as well, and that one checks their newer signatures.',
      basis: ['B:b2-spend', 'B:b2-ordinary-initiation', 'B:b3'], quotes: ['tested', 'stops', 'incoming-checks'] }
  ] },
  { id: 'guardians', name: 'The guardians step in', scenario: 'Guardians initiating recovery', beats: [
    { id: 'guardians-1', cta: 'Name key 2 and verifier 2', by: ['initiateVerifierRecovery'], focus: 'cancelRecovery',
      state: st('B', 'silent', replacing('0'), { spent: ['1'] }), doors: doors(X, O, X, X, X, X),
      answer: 'The clock is running, and only the holder can stop it.',
      say: 'The holder cancels with the older signature alone. The guardians cannot take their own request back: withdrawing needs verifier 1, which is silent. In these first minutes the lab saw every act but the cancellation refused.',
      basis: ['B:b3', 'B:b3-classical-cancellation-while-unavailable', 'B:b3-quorum-withdrawal-while-unavailable', 'B:b3-execution-at-once'], quotes: ['same', 'withdrawal'] }
  ] },
  { id: 'cancel', name: 'The holder cancels', scenario: 'A holder cancelling a request', beats: [
    { id: 'cancel-1', cta: 'The holder cancels', by: ['cancelRecovery'], focus: 'initiateVerifierRecovery',
      state: st('B', 'silent', null, { spent: ['1'], used: '1', ended: 'cancelled' }), doors: doors(X, N, N, X, O, X),
      answer: 'The holder stopped the request with the older signature alone.',
      say: 'Cancelling works while the verifier is silent. It is also counted: this vault allows {{limit-w}} cancellations until the next takeover. The guardians can ask again.',
      basis: ['B:b8', 'B:b9'], quotes: ['cancel'] },
    { id: 'cancel-2', cta: 'Ask again, cancel again', by: ['initiateVerifierRecovery', 'cancelRecovery'], focus: 'initiateVerifierRecovery',
      state: st('B', 'silent', null, { spent: ['1'], used: '2', ended: 'cancelled' }), doors: doors(N, N, N, N, O, N),
      answer: 'The guardians asked again, and the holder stopped that too.',
      say: 'That was the last cancellation until the next takeover. The lab then tried another request, and it was accepted. The rest of the wall was not measured at this moment, with both cancellations used.',
      basis: ['B:b9', 'B:b10', 'B:b11'], quotes: ['cancel'] },
    { id: 'cancel-3', cta: 'The guardians ask once more', by: ['initiateVerifierRecovery'], focus: 'cancelRecovery',
      state: st('B', 'silent', replacing('0'), { spent: ['1'], used: '2' }), doors: doors(N, X, N, X, N, N),
      answer: 'Another request, and the holder can no longer cancel it.',
      say: 'The cancellation was refused because the count is used up. In the lab\'s run this request reached day {{day-open}} and key 2 took over, which set the count back to zero.',
      basis: ['B:b11', 'B:b11-third-classical-cancellation', 'B:b12'], quotes: ['cancel'] }
  ] },
  { id: 'returns', name: 'The verifier returns', scenario: 'A verifier becoming available again', beats: [
    { id: 'returns-1', cta: 'Let the verifier answer again', by: ['cut'], focus: 'cancelRecoveryByQuorum',
      state: st('B', 'answers', replacing('0'), { spent: ['1'] }), doors: doors(O, O, O, N, X, N),
      answer: 'The verifier is back. The request does not stop by itself.',
      say: 'Here no cancellation has been used yet, and the request is still waiting. Spending works, and now both the holder and the guardians can stop the request. If nobody does, the wait goes on.',
      basis: ['B:b4-spend', 'B:b4-classical-cancellation', 'B:b4-quorum-withdrawal', 'B:b4-second-replacing-initiation'], quotes: ['again', 'n-1'] },
    { id: 'returns-2', cta: 'Nobody stops it', by: ['wait'], focus: 'executeRecovery',
      state: st('B', 'answers', replacing(OPEN_AT), { spent: ['1'] }), doors: doors(N, N, N, N, N, O),
      answer: 'Day {{day-open}}. Key 2 can take over and replace a verifier that answers.',
      say: 'The lab saw this kind of request refused while the verifier answered, and then saw this one carried out with the verifier answering. Whether that should be tested a second time is still open, and it is the Vault owner\'s decision.',
      basis: ['B:b1-replacing-initiation-while-the-verifier-answers', 'B:b4-execution-with-the-verifier-answering'], quotes: ['nobody', 'corrected', 'open-1'] }
  ] },
  { id: 'maturity', name: 'The wait is over', scenario: 'Recovery reaching maturity', beats: [
    { id: 'maturity-1', cta: 'Now with the verifier still silent', by: ['cut'], focus: 'executeRecovery',
      state: st('B', 'silent', replacing(OPEN_AT), { spent: ['1'] }), doors: doors(N, N, N, N, N, O),
      answer: 'Day {{day-open}}. Key 2 can take over while the old verifier is silent.',
      say: 'Taking over needs both signatures of key 2. Verifier 2, which the request names, checks the newer one.',
      basis: ['B:b3-execution-one-second-early', 'B:b3-execution-at-maturity', 'B:b3-execution-classical-only'], quotes: ['window'] },
    { id: 'maturity-2', cta: 'Key 2 takes over', by: ['executeRecovery'], focus: 'spend', derived: true,
      state: st('B', 'answers', null, { spent: ['1'], holder: '2', verifierNo: '2', ended: 'taken' }), doors: doors(O, N, N, O, X, X),
      answer: 'Control came back. The money spent before did not.',
      say: 'Key 2 holds the vault and verifier 2 checks for it, both installed in one call. The holder can spend again. What was spent at the start is still outside.',
      basis: ['B:b12', 'B:b13', 'B:b12-spend-by-the-superseded-credential'], quotes: ['one-call', 'installed'] }
  ] },
  { id: 'expiry', name: 'The request runs out', scenario: 'A recovery request expiring', beats: [
    { id: 'expiry-1', cta: 'What if nobody had taken over', by: ['cut'], focus: 'executeRecovery',
      state: st('B', 'silent', replacing(CLOSE_AT), { spent: ['1'] }), doors: doors(N, X, N, N, O, X),
      answer: 'Day {{day-close}}. The gate is shut and the request has run out.',
      say: 'The lab tried the takeover on throwaway copies of the vault: accepted in the last second of the window, refused in the next. Here nobody took over, so key 1 and verifier 1 are still in place. The guardians can ask again.',
      basis: ['B:b3-execution-in-the-last-second', 'B:b3-execution-at-expiry', 'B:b3-initiation-at-expiry'], quotes: ['window', 'expiry'] },
    { id: 'expiry-2', cta: 'The guardians ask again', by: ['initiateVerifierRecovery'], focus: 'cancelRecovery',
      state: st('B', 'silent', replacing('0'), { spent: ['1'] }), doors: doors(X, O, X, X, X, X),
      answer: 'A new request starts a new wait from day 0.',
      say: 'The request that ran out did not block this one, and gave it no head start. From here the wall is yours: press a doorway, silence the verifier, drag the request through the days.',
      basis: ['B:b3-initiation-at-expiry', 'B:b3-initiation-in-the-last-live-second'], quotes: ['expiry'] }
  ] }
];

// Situations the documentation review itself lists as unmeasured. The first is already an empty cell. The second
// depends on how the last request ended, which the wall's situations do not record, so it is named here.
const gaps = [
  { vault: 'B', act: 'initiateRecovery', when: { verifier: 'answers', phases: ['waiting', 'open'], kind: 'replacing' }, quote: 'n-1' },
  { vault: 'B', act: 'initiateVerifierRecovery', when: { verifier: 'answers', phases: ['none'], ended: 'cancelled' }, quote: 'n-2' },
  { vault: 'B', act: 'initiateVerifierRecovery', when: { verifier: 'answers', phases: ['expired'], kind: 'replacing', at: 'expiry' }, quote: 'n-2' } // of a later second the review says nothing
];

// Limits of the way out, from other vaults of the second study. Each names its calls and their recorded outcomes.
const cases = [
  { id: 'named', title: 'The way out has to be named in advance',
    text: 'In a vault born with no other verifier code named, a fully approved request to move to a working verifier was refused. So were spending and an ordinary recovery. That vault stayed shut.',
    calls: ['rn:n0-replacement-by-a-working-verifier=VerifierNotEligible', 'rn:n0-spend=PqRejected', 'rn:n0-ordinary-initiation=GuardianPqRejected(0)'], quotes: ['no-code'] },
  { id: 'both', title: 'The new verifier has to answer too',
    text: 'Where the verifier named in the request went silent before the gate opened, the takeover was refused and nothing was installed. When it answered again, a fresh proof was accepted.',
    calls: ['rs:s3-execution-while-the-named-replacement-does-not-answer=IncomingPqRejected', 'rs:s5=ACCEPT'], quotes: [] },
  { id: 'allowance', title: 'A working verifier can fail the test',
    text: 'The vault tests its verifier on a fixed budget of computing. One vault was born with a budget too small for a single check. Its verifier worked, failed the test all the same, and a request to replace it was accepted.',
    calls: ['rp:p0-spend=ACCEPT', 'rp:p0-replacing-initiation-under-a-working-verifier=ACCEPT'], quotes: ['allowance'] },
  { id: 'right', title: 'Answering is not the same as being right',
    text: 'Code that says yes to everything counted as a working verifier. It let a spend through on the older signature alone, and the way out stayed shut.',
    calls: ['rt:u0-spend-with-ecdsa-alone=ACCEPT', 'rt:u0-replacing-initiation=VerifierAvailable'], quotes: ['availability'] },
  { id: 'vouches', title: 'The new verifier vouches for itself',
    text: 'It checks the guardians\' newer signatures, and later the new key\'s. Where a verifier that says yes to almost everything had been named at birth, a request was accepted on older signatures alone, and so, separately, was a takeover.',
    calls: ['rw:w0-initiation-with-ecdsa-alone=ACCEPT', 'rw:w1-execution-with-ecdsa-alone=ACCEPT', 'rw:w1-execution-ecdsa-by-another=BadIncomingSignature'], quotes: ['vouches'] }
];

const decisions = ['open-1', 'open-2', 'open-3', 'open-4', 'open-5', 'open-6'];

export default { meta, classes, fonts, studies, vaults, later, figures, quotes, acts, rules, reasons, moments, gaps, cases, decisions };
