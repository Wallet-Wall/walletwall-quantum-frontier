# The Living Recovery (recovery/)

**WalletWall | Recovery** is an interactive research exhibit built around one question:

> When something goes wrong, who can still act?

The page shows one wall of a vault. Each doorway is one act at one moment: spend, cancel, withdraw, name a new key, name a
new key and verifier, take over. A doorway is open if WalletWall's Quantum Lab saw the act accepted in that vault at that
moment, and bricked up if the lab saw it refused. If no properly made call was on record there by the research cutoff, it
is a dashed outline that says "Not measured", even where the rules would allow the act. It says "Not measured here" if a
later study made such a call to another vault. The first prototype has no doorway for naming a new verifier, and the wall
says so. A reader walks through eight moments, or moves the two things that change the wall, the time since a request and,
in the second prototype, the verifier, and sees which doorways answer.

The exhibit is one self-contained HTML page, `dist/living-recovery.html`. It loads nothing, sends nothing and stores
nothing.

## What it is not

- **Not new research.** It presents four studies already merged in
  [walletwall-quantum-lab](https://github.com/Wallet-Wall/walletwall-quantum-lab), read at one pinned commit. It measures
  nothing itself. Sorting the lab's calls into situations, and the counts and comparisons it marks as derived, are this
  exhibit's work; every outcome is the lab's.
- **Not a product.** The two vaults are separate experimental prototypes on a local simulated chain. The page shows no
  vault that combines them, and the Vault's own status for them, `GEN2_NOT_ADMITTED`, is unchanged.
- **Not a decision.** The documentation review leaves six decisions to the Vault's owner. The page lists them as open and
  takes no position on them.
- **Not about anyone.** There are no real wallets, addresses, credentials or transactions. The keys were made for the
  tests, and the asset is made up.

## The eight moments

| Moment | Scenario | Prototype | What the reader sees |
| --- | --- | --- | --- |
| An ordinary day | Normal operation | first | The holder spends. Two of the three guardians could already name a new key. |
| The key is lost | A lost credential | first | Nobody can use the holder's doorway. Two guardians name key 2, seven days pass, and key 2 takes over. |
| The verifier goes silent | A verifier becoming unavailable | second | The holder cannot spend. One doorway opens because the verifier failed the vault's test: naming a new key and a new verifier together. |
| The guardians step in | Guardians initiating recovery | second | While the verifier is silent, only the holder can stop the request. The guardians cannot withdraw it. |
| The holder cancels | A holder cancelling a request | second | The older signature alone is enough. After two cancellations, the holder cannot cancel the next request. |
| The verifier returns | A verifier becoming available again | second | The request does not stop by itself. The holder can still stop it, and now the guardians can too. |
| The wait is over | Recovery reaching maturity | second | On day 7 key 2 takes over, and verifier 2 with it. The money spent before stays outside. |
| The request runs out | A recovery request expiring | second | On day 21 the gate is shut, because the request has run out. A new request starts a new wait from day 0. |

The first prototype is the lab's delayed recovery vault (pull request 28). The second is its verifier-independent
recovery vault (pull request 29). The lost key is a premise of the page: the studies script who signs, not why. Each story
is told from the run of one vault. A later study ran the same contracts in other vaults, and no scene uses its calls.

## How a doorway is decided

The page never works out who may act. It looks up what the lab recorded.

1. `tools/derive.mjs` reads the sealed records of the two studies behind the wall, and for step 6 those of a later one.
   It keeps the properly made calls of the six acts and files each one under the situation it was made in: the verifier
   answering or silent; no request, or one that is waiting, past its wait or run out; whether the request also names a
   new verifier; whether the holder has a cancellation left. It keeps the second of the call, counted from the request,
   and how many cancellations had been used before it.
2. If two calls of one act in one situation ended differently, the build stops. Situations that the documentation review
   itself lists as not on record stay dashed even where a nearby call exists.
3. `src/model.js` names the situation and the second the reader is at, and looks up the calls made then. Only they can
   open a doorway or brick it up. At any other second it is "Not measured". The first stop of the timeline stands for
   the first minutes, which means every call up to 1,000 seconds after the request. With no request no clock runs, and
   the situation is the moment. The vault counts the holder's cancellations, so Cancel stands only for calls made with
   the same number used. The other doorways tell only whether one is left, and their evidence says where a call was made
   with another number used. Where that alone sets a dashed doorway apart from a call the lab made at the same moment, the
   words beside it say so. The build replays the model against every properly made call of the two runs on the wall that
   was accepted, and writes no page if the state it predicts differs from the recorded one.
4. What the documents say is kept apart from what the lab saw. `claims/registry.mjs` lists the rules, each with the
   sentences it rests on. Where a rule speaks of the act, the page writes "The rules allow it" or "The rules refuse it"
   under the dashed doorway, and the doorway stays dashed. With the key lost, "Nobody holds key 1" takes the place of a
   rule that would let the holder act. The build refuses a rule that any properly made call contradicts, one with a
   quotation that has none of the words "is", "are", "can", "cannot", "blocks" and "answers", and one that lets an act
   through where the silent verifier would have to check a signature. The second of these checks reads words and not
   their meaning: whether a sentence states its rule is for a reader to judge.
5. Each scene states which doorways it relies on being open, shut or not measured, and the build compares that with the
   records. It does the same for the words that say when each act was accepted.
6. A later study, Gen-2 recovery conformance 04, called other vaults that have the same two contracts and the same
   settings. The build compares the contract files and the settings, its verifier and what may replace it included, before
   it sets such a vault beside one of the wall's, and stops if one of its calls contradicts a doorway or a rule. Its 43
   calls that meet a dashed doorway are listed on
   the page, each with its study, its vault and its second. They fill no doorway, belong to no scene, and are never joined
   with another run. The doorway stays dashed, and its caption says "Accepted in another vault" or "Refused in another
   vault", or "Nobody holds key 1" where the key is lost and the act would need it. Seven of them were made at seconds for
   which the wall has no stop. They keep those seconds in the list, and no stop of the wall speaks for them. The study's
   two vaults that allow no cancellation have another setting than the wall's, so their calls are left out and only
   counted. No other vault of the two studies behind the wall that has the same contract was called at a moment that the
   wall leaves dashed. The build checks that too, because the words beside a dashed doorway speak of every study cited.
7. The lab also sent nine earlier calls again in one of those vaults, while nothing in them had gone out of date. The page
   counts no call that was sent again as properly made. Seven of these meet dashed doorways, which name them in the same
   way and call each a repeat. They have a list of their own, with their own seconds, and the evidence names the call that
   each repeats. At their moments the other two had the same answer as the wall's own run. The build works out from the
   records whether anything in such a call was out of date, and stops if the page would list one where something was.

Beside the answer the page always says how many cancellations are left until the next takeover: the number the vault allows,
less those used since the last one. It is an allowance, not a permission. With no request on record, or one that has run
out, there is nothing to cancel, however many are left. Whether the lab saw a cancellation accepted at a moment is shown
by the Cancel doorway alone, and beside the wall the page says so whenever Cancel is chosen. The answer and the allowance
stand together. They stay in sight while the wall scrolls, except in a window lower than 420 pixels.

## Evidence

The exhibit presents Quantum Lab commit `9561c7e49a141c39e483ad863e36af6518926c44`. It is the merge of pull request 34 and
contains the other three studies. The day it was made, December 23, 2026 (UTC), is the research cutoff. The build reads it
from the commit itself. The introduction, the text over the tables, the limits, the kinds of evidence, the ledger and the
words beside every dashed doorway name that day. The answer over the wall, the line about a request that was moved and the
captions under the doorways are short and do not repeat it.

| Study | Pull request | What it gives this page |
| --- | --- | --- |
| Gen-2 stateful conformance 03 | [28](https://github.com/Wallet-Wall/walletwall-quantum-lab/pull/28) | The first prototype's calls and records |
| Gen-2 verifier conformance 02 | [29](https://github.com/Wallet-Wall/walletwall-quantum-lab/pull/29) | The second prototype's calls and records, with its verifier silenced and restored |
| Gen-2 documentation review 01 | [32](https://github.com/Wallet-Wall/walletwall-quantum-lab/pull/32) | What the first two studies do and do not establish, what was not on record when it was written, and the open decisions |
| Gen-2 recovery conformance 04 | [34](https://github.com/Wallet-Wall/walletwall-quantum-lab/pull/34) | Later calls to other vaults with the same contracts, listed under the tables. A dashed doorway may name one, and none fills a doorway |

- [`PROVENANCE.md`](PROVENANCE.md) is the evidence map. The build generates it: every scene, act, doorway, figure and
  quotation, with the sealed call, file and line it rests on. On the page, "Show the evidence" opens the same record.
- The kinds of evidence are the Living Exhibit's six, word for word. This page uses four of them: measured, derived,
  conditional and open. A value set before a run, such as the length of the wait, is marked as a test setting, which is
  not a kind of evidence. The build checks each mark against where the value comes from. A scene that compares balances
  is marked derived as well as measured.
- What stands beside one prototype is quoted from that prototype's own study, or from the review, which covers both. The
  build refuses anything else.
- The page can compute the SHA-512 of the data it carries. A match shows only that the data agrees with the digest
  embedded beside it. `dist/SHA512SUMS` in a copy you trust is the independent check.

## What the page does not show

The page says this itself, under "Where the way out ends":

- It does not show that either contract is correct or safe.
- Each scene arranges situations that the lab reached in one long scripted run per vault. The page puts them in its own
  order and numbers the keys and the verifiers as a scene uses them. The cancellations that are left are counted the same
  way. In the second prototype's run, what follows a request for a new key alone was tried only after the verifier had
  been replaced once, and so it was in the later study's vault vc. With the first verifier still in place the studies hold
  one such call, made to vault ve.
- Many calls were tried on a copy of the vault that was then thrown away. The evidence for each call says so.
- The lab tried the first minutes after a request and moments close to the beginning of day 7 and of day 21, not the days
  between. On those days every doorway is a dashed outline. A rule written under a dashed doorway comes from the
  documents. It is not a result. Take over is drawn as wide as the days the vault sets for it, from day 7 until day 21
  begins. That width is a setting, not a result.
- An outage here is a test verifier that fails every call, not a model of how a real verifier fails.
- Replacing the guardians is not shown. In the first prototype the outcome depended on who was being seated, and the second
  has no such act.

## Build and verify

Node.js 24 and git, no other dependencies, from the repository root. There are two stages, and only the first uses the
network:

```text
node recovery/tools/fetch-research.mjs            prepare the research cache (the one step that uses the network)
node recovery/tools/fetch-research.mjs --head     the same, and also fetch Quantum Lab's main, only to report later research

node recovery/tools/build.mjs                     verify every claim, then write recovery/dist/ and recovery/PROVENANCE.md
node recovery/tools/build.mjs --check             verify every claim and compare with the committed files (no writes)
node recovery/tools/build.mjs --research-commit   print the pinned research commit
node --test --test-reporter=tap recovery/test/build.test.mjs recovery/test/model.test.mjs recovery/test/page.test.mjs recovery/test/provenance.test.mjs recovery/test/repo.test.mjs

node recovery/tools/serve.mjs                     show the built page on http://127.0.0.1:5394/ (loopback only)
node recovery/tools/xcheck.mjs                    check it in three browser engines (needs Playwright; not part of CI)
```

**The exhibit presents one research commit and is verified against exactly that commit.** `claims/registry.mjs` names it.
The build reads every cited file at that commit from Git objects, offline, and requires each to equal its SHA-512 pin in
`claims/pins.json`. It opens the three sealed evidence packages, checks their checksums and identities, sorts the calls,
checks every figure, quotation and scene, and requires the committed `dist/` and `PROVENANCE.md` to be exactly what those
bytes produce. It also refuses digits typed into the text, non-ASCII bytes and any external load. Exit code 2 means it
could not verify (the cache, the commit or a file is missing). Exit code 1 means a claim, a pin or a committed file does
not hold.

**The research is in another repository, so it is fetched into a research cache.** This repository's Git objects use the
SHA-256 format and Quantum Lab's use SHA-1, so the pinned commit cannot be stored here. `tools/fetch-research.mjs` fetches
it by its exact id, at depth one, into a separate bare repository (`recovery/.research/`, never committed;
`RECOVERY_RESEARCH_GIT_DIR` names another location). Everything else reads that cache offline, and CI runs it
with git transports disabled.

**Presenting newer research is a deliberate change.** Name the new commit in `claims/registry.mjs`, run `build.mjs --pin`,
rebuild and review. The research cutoff follows from the commit. When the cache also holds Quantum Lab's main, the build
reports whether a cited file has changed since the pin, and uses nothing from it.

**The browser check** (`tools/xcheck.mjs`; set `PLAYWRIGHT_CORE` to an installed `playwright-core`) opens the built page
in Chromium from 320 to 1920 pixels wide, and in Firefox and WebKit from 390 to 1440, once as a phone held sideways. It
goes through every scene and compares the wall with the page's data. The answer has to stay at the top of the window
with the allowance, with just the room kept free below them that they need, and the words of the chosen doorway close
under its storey, for the keyboard in the same order as for the eye. In three scenes it presses each doorway after each
other one, and it drags the days, and nothing the reader touches may move on the screen by more than a pixel. From six
places on the page it goes through the story and back, in one context of each engine at nine more window sizes: nothing
may move if at least half of the doorway where the story goes on is in sight, and if less is, the page has to bring it
there, with the first line of its words. It presses the two buttons twice and four times quickly, and no press may reach
anything else, while a press at another place, a key and the wheel have to work at once. It presses the act in the words
of every doorway twice at one spot: the second press has to be a second act where the button still offers the same one,
and may do nothing anywhere else. Whatever brings the page to rest after an act, another act that has come to that spot
has to wait for 0.28 seconds from then, and not much longer: after a glide, after one that a key, a press, the wheel, a
finger or a script has ended, on a turned phone, and when the browser is held up. Scrolling, the keyboard and a press
elsewhere have to work meanwhile. Steps and acts by keyboard may not guard any spot at all. While the page glides it
turns the wheel, presses keys and the wall, scrolls back, scrolls with a finger, turns the phone and zooms in with two
fingers, and the page may not go against it. After every jump from the tables or from the later study's list the doorway
has to be in sight, and
where the wall has storeys the first line of its words as well. In four scenes it moves the request to every whole day
and requires every doorway to be dashed on each day without a call in that vault's run. By keyboard it also stops at the
last second before day 7 and before day 21, it moves a request back in time, and after a jump from an evidence panel it
requires the words beside the wall to name the second the request is at now. In every scene, and in some that no scene
shows, it reads the sentence beside the wall and the panel behind each doorway, which may say that the lab saw something
only where the doorway shows a result. It opens every evidence panel of the tables and of the limits, and shows every
filled cell of the tables on the wall. It opens each of the later study's calls too, and from there the doorway on the
wall has to be dashed, at the second of the call, and name the other vault. From every moment to every other it requires
bare wall behind the bricks while they are laid, unless the doorway was open before. It also covers controls that are
out of sight when they get the focus, touch, reduced motion, the shuffled bricks, forced colours, a browser without
JavaScript, overlapping or cut-off labels, whether Take over stands exactly between the marks of day 7 and day 21 and an
open one says what it stands for, whether the hidden line for screen readers keeps words that were true of another
second, whether the page is wider than its window even for one frame, while something moves or the window narrows, the
names and states given to assistive technology, network requests, storage and the console. Its WebKit is Playwright's
build, not Safari, and reading the accessibility tree is not the same as using a screen reader.

## Layout

```text
recovery/src/          page template, styles, the state machine (model.js), the wall (wall.js), the page script (app.js) and the
                       digest comparison (integrity.js)
recovery/claims/       registry.mjs: studies, scenes, figures, quotations and limits, each with its source; pins.json
recovery/tools/        derive.mjs: sealed calls to doorways; assemble.mjs: verification; page.mjs: the page and the evidence map;
                       build.mjs; research-cache.mjs; fetch-research.mjs; serve.mjs; xcheck.mjs
recovery/test/         the evidence (provenance), the state machine (model), the page, the build at the command line, and the
                       repository files this exhibit relies on (repo)
recovery/fonts/        Sora, Manrope and IBM Plex Mono (Latin subsets) as base64 text, with their licences
recovery/dist/         the built page, its data bundle and SHA512SUMS
recovery/PROVENANCE.md the generated evidence map
recovery/DESIGN.md     visual and interaction direction
```

`dist/recovery-data.json` is the page's data: JCS-WW canonical text (RFC 8785 with JSON numbers refused, as in the lab's
artifact contract), written without a final LF so that its SHA-512 equals the digest the page recomputes. It is a
presentation bundle of this exhibit, not a lab research artifact.

## Publishing (owner decisions)

Merging this folder publishes nothing. Publishing the page as a Claude artifact, deploying it to the WalletWall website
and promoting it are separate decisions for the owner.

## Licence

MIT, as the rest of this repository (`../LICENSE`). The three typefaces are used under the SIL Open Font License 1.1
(SIL OFL 1.1); each licence text is in `fonts/OFL-*.txt`. What this exhibit reuses from its siblings is listed in
`../THIRD-PARTY-NOTICES.md`.
