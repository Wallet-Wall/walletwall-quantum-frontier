# Visual and interaction direction: the Living Recovery

## Idea

**Authority is a doorway.** The exhibit is the elevation of one wall. Each doorway is one act by one party. What a reader
has to know at any moment, who can still act, is which doorways are open, and that can be seen before a word is read.

Everything on the wall stands for something in the research: a party, an act, a signature, a day, a sum. A shape that
carries none of these is not drawn.

## Materials

| Material | Where it is | What it means here |
| --- | --- | --- |
| Charcoal | the wall, across the full width | the vault: what stands between the parties and the money |
| Paper | the page, and an open doorway | a way through; the page's own paper shows through the wall |
| Brick (terracotta) | a doorway bricked up; keys, verifiers and the request; the main button | an act refused; a thing that can be placed, moved or named |
| Bare wall, dashed outline | a doorway with no properly made call on record at this moment | not measured |
| Sandstone | one brick on the ground outside per spend | 1,000 units that have left the vault |
| Ink | text; the answer to the question is set in brick red | never covered, and never recoloured for motion |

Brick is never a background. It appears only where something is shut or is being pointed at, so a bricked-up doorway is the
strongest thing on the page.

**Type.** Sora for the question and the answers, Manrope for text, IBM Plex Mono for days, signatures, identifiers and
digests. Corners are square (1 px at most). There is one palette in every viewer theme; the brand defines no dark theme.

## The wall

| State | What is drawn | Word under it |
| --- | --- | --- |
| The lab saw the act accepted at this moment | paper, with a sandstone reveal on two sides | Open |
| The lab saw the act refused at this moment | brick in running bond, and the reason in words | Shut |
| Neither is on record for this moment | a dashed outline on bare wall | Not measured |
| This prototype has no such act | bare wall | No doorway |

The word always stands under the drawing, so neither colour nor shape carries a meaning alone. The chosen doorway has a dark
threshold. An open doorway whose key is lost is filled with sandstone instead of paper, and its caption says that nobody
holds the key.

**One doorway, one moment.** While a request is on record, a doorway is open or bricked up only at a second at which
the lab tried the act. The first stop of the rail stands for the first minutes, up to 1,000 seconds after the request,
and the panel below names the seconds. At every other second the doorway is a dashed outline. With no request no clock
runs, and the situation is the moment. The vault counts the holder's cancellations, so Cancel stands only for calls
made with the same number used. The other doorways tell only whether one is left. Where the documents give a rule, the
caption adds "The rules allow it" or "The rules refuse it". Both look the same, in the grey of any other caption,
because a rule is not a result and must not look like one. With the key lost, a rule that would let the holder act
gives way to "Nobody holds key 1", the caption an open doorway has then, so the wall never suggests on the days between
that the holder can still act.

**Order.** The two ways to stop a request stand together (Cancel, then Withdraw). The two ways to open one stand next
to the gate they lead to (Name a new key, Name a new key and verifier). Take over is the gate, and it is as wide as the
days the vault sets for it, from day 7 until day 21 begins. That width is a setting, not a result: the gate is open only
at a second the lab tried. The words beside the wall then say that it stands for that second only, and while another
doorway is chosen, "Measured at this second" stands under it.

**The lintel.** Above each doorway are the signatures the act needs, as bricks: EC for the older kind, PQ for the newer. A
newer signature has to be checked by a verifier. When that verifier is silent, each brick it would check drops one course out
of register, and the reader can see why the doorway shut.

**Keys are bricks with numbers.** The holder's key, the verifier and the new key each carry a number that stays with them. A
request is a stone made of the bricks it names: the new key alone, or the new key and a new verifier.

## Time

One unit is one day on the rail, one brick on the wall and one column of the grid. The wait is seven units and the gate is
fourteen, standing directly between the marks of day 7 and day 21, so a waiting period is a distance the reader can see.
On a phone a day is narrower than a brick, but the gate still stands under its days. The rail runs three days past the
end, so that an expired request stays visible.

The request is the handle of a native range input. A drag follows the hand, and the doorways are dashed for most of the
way. It catches for a third of a day on either side of days 0, 7 and 21, the whole-day stops at which the lab made
calls. Past that, on the same day, the label says "later on", so one label never stands for two different walls. The
request comes to rest on a whole day. The arrow keys move by a day, and also stop at the last second of the wait and at
the last second of the fourteen days: the lab tried both sides of both edges, and a hand could not find them. Page Up
and Page Down move by seven whole days, Home goes to day 0 and End to day 24.

The main button names the next step of the story and rests where that step cannot be carried out on what the wall shows. On
day 10, for example, nobody tried the takeover, so the button cannot show one. "Put it back", beside it, returns to the
scene.

## Motion

The wall is still until the reader does something. Then it shows what that act changed, in whole units, without overshoot.

| The reader | What moves |
| --- | --- |
| names a new key, or a new key and verifier | a stone leaves from behind that doorway and comes to rest on day 0 |
| cancels or withdraws | the stone goes back behind the doorway that stopped it |
| lets time pass | the stone travels along the days; every doorway changes to what was measured at the new moment, or to a dashed outline |
| takes over | the named key travels from the rail to the holder's place, and a named verifier to the verifier's |
| spends | one sandstone brick comes out of the Spend doorway to the ground outside; nothing on the wall brings it back |
| silences the verifier | the signatures it would check drop out of register; every doorway changes to what was measured with the verifier silent, or to a dashed outline |

A doorway is bricked up brick by brick, and cleared the same way, each time in a newly shuffled order. A brick takes 180 ms,
and all of them start within 340 ms. The order is the only thing on the page that is left to chance. Which doorways are
bricked up never is. Bricks are laid on bare wall, so a doorway that was not measured never lights up on its way to being
shut. One that was open keeps its light until the last brick is in, 520 ms after the first starts. A stone's journey takes
440 ms. A travelling brick passes behind the lettering and is blank on the way, so no word is covered and no two words cross.
Jumping to another scene plays no journey, because no act led there. A stone that is on the rail already slides to its new
day in 140 ms.

A reader who asks for reduced motion gets every change at rest.

## Three layouts

The wall decides by its own width, not the screen's.

| Width of the wall | Layout |
| --- | --- |
| 1178 px or more | one storey: holder, guardians and gate side by side, with the verifier and the days on top |
| 712 to 1177 px | two storeys: holder and guardians above, the days and the gate below |
| less than 712 px | three storeys: holder, guardians, gate |

On a phone the answer and the two buttons stay at the top of the screen while the wall scrolls beneath them.

The wall is as wide as the window and ends at the window's edge. At rest nothing on it passes that edge. The words beside a
sliding stone can, for a moment, and a phone answers a page wider than its window by zooming out.

## Reading it without seeing it

- One sentence always answers the question, and is announced when it changes. The words of a doorway are announced when it
  is chosen, and again if the request moves and they change while the sentence does not.
- Every doorway is a button named by its act, its state and its reason, for example "Take over Shut Too early." The first
  press chooses it. A second press goes through, if it is open.
- Focus follows the order of the wall, and the ring is always visible. On the slider it is drawn around the stone.
- On a narrow screen the answer stays at the top while the wall scrolls under it. What gets the focus stops below it, and
  in the tables beside the fixed first column. A window lower than 420 pixels lets the answer scroll away.
- The evidence opens in one dialog, which takes focus and gives it back. Its Close button stays in view.
- The page arrives showing its first scene. Without JavaScript it stays there, says so, and shows no control that needs the
  script. The tables below the wall have a row for every moment the lab tried, either way.
- In forced colours a bricked-up doorway is a solid block with joints, and "Not measured" keeps its dashes.

## What is never drawn

Locks, shields, ticks, warning signs, glowing edges, network diagrams, gauges, scores and countdowns. No person, no currency,
no real address. No estimate where the studies are silent. No vault that combines the two prototypes.
