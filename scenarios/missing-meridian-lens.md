# The Missing Meridian Lens
An original cooperative mystery for the Astronomer’s Library · scenario 01

**Players:** 3–4 (plus optional facilitator) · **Duration:** 15–25 minutes · **Difficulty:** introductory.

## Public opening
Tonight the library's great telescope is due to make its first observation of a rare celestial conjunction. The Meridian Lens, a unique brass-rimmed optical element, has vanished from its mounting. The door to the observatory is sealed. You have until the imaginary midnight bell to work out what happened, recover the lens, and decide whether it is safe to proceed with the observation.

**Win condition:** identify who moved the lens, why, and where it is now. Cite two independent pieces of evidence for the explanation, then recover it. There is no combat, no individual winner and no secret traitor.

## Roles
Deal one private card per player. If only three players join, use the first three roles; the optional fourth role's clue is printed on the library desk instead. Players may share their information verbally.

| Role | Private knowledge (read only to that player) |
|---|---|
| Archivist | An old catalogue identifies the Meridian Lens by the mark M-17. The right-hand catalogue bank's lowest central drawer is reserved for damaged instruments. |
| Apprentice astronomer | Just before the observatory closed, you heard its caretaker say: “I won't risk a damaged lens at midnight.” You did not see anyone remove it. |
| Instrument maker | A lens can be dangerous to the instrument if its rim is cracked; the repair protocol is to label it and store it in the padded quarantine drawer, never in the telescope. |
| Visiting researcher (optional) | The keeper's initials are I.V. You saw a small padded brass case being carried toward the library's catalogue shelves, but not where it was placed. |

## The facilitator's solution (spoiler)
Keeper Iona Vale removed M-17 deliberately and safely after discovering a hairline crack in the rim. She stored it in the padded quarantine drawer: the lowest central drawer in the right-hand catalogue bank when facing the library doors. She returned to the instrument room and left a maintenance log. The group should not reinstall the damaged lens. This is a procedural mystery, not a theft.

## Run of play
1. **Briefing (2 minutes).** Gather by the window desk. Read the public opening. Assign roles privately; ask players to introduce themselves without reading their private clue until they choose to share it. Confirm controls and use existing group voice chat.
2. **Search the library (4 minutes).** The host reads the open catalogue card beside the door: “M-17: Meridian Lens. Quarantine: right catalogue, bottom central drawer.” Let players inspect the drawers and test the wand. If players open the correct drawer already, provide the case clue but withhold the final explanation until they check the log.
3. **Unlock and enter (3 minutes).** The host points out the circular star dial. A wand strike lights it, it rotates once, and both doors open. Encourage at least one player to stay in the library while another enters the observatory and reports back. Use normal multiplayer voice for now.
4. **Check the telescope (5 minutes).** In the observatory, a player examines the telescope. Read the maintenance log: “I.V. — M-17 removed after inspection. Fine radial crack detected in the brass rim. Hold until tested. Do not mount tonight.” The optional visitor's paper also reads: “Keeper: Iona Vale.” The group connects the log with the catalogue and discusses the motive.
5. **Recover and explain (4 minutes).** Return to the correct drawer. The host reveals: “A padded brass case marked M-17. Inspection tag: QUARANTINE.” Ask the group to explain the keeper's identity, safety reason, and storage place. Two players should give independent pieces of evidence. Close with the decision to postpone the observation and protect the instrument.

## Host clue cards
Reveal only when the players have reached the location or explicitly inspected the relevant object. These can be read aloud now; later they can become interactive notes.
- Window desk / catalogue: “M-17: Meridian Lens. Quarantine: right catalogue, bottom central drawer.”
- Observatory / telescope: “I.V. — M-17 removed after inspection. Fine radial crack detected in the brass rim. Hold until tested. Do not mount tonight.”
- Observatory / keeper register: “I. Vale — Iona Vale, keeper of instruments.”
- Right catalogue, bottom central drawer: “Padded brass case marked M-17. Inspection tag: QUARANTINE.”
- Optional visitor's note (if not assigned): “A small padded brass case was carried from the observatory towards the catalogue shelves.”

## Hint ladder
Use only as needed, with no penalty.
1. “The lens’s identifying mark matters more than its appearance.”
2. “The telescope log may explain why the lens was moved; the catalogue may explain where.”
3. “Find M-17 in the lowest central drawer on the right facing the doors, then cross-check its safety tag.”

## What is playable now, and what is still needed
The v0.14 library has the animated star-dial doors, walkable passage, observatory, decorative telescope and catalogue drawers. v0.15-dev has local two-tab presence, door and lamp sync, not Internet multiplayer. Drawers are not currently shared; the telescope is not yet a clickable clue; printed cards, clue UI, host controls and role delivery do not exist yet. A human facilitator can run the story by reading clue cards, even on independent solo copies using existing voice chat. When Photon is connected, players can see one another, share the doorway and eventually share all scenario actions.

## First host controls (development brief, not implemented)
- Start scenario: reset stage and timer; display public opening.
- Assign roles privately: essential trio first; fourth optional. No role is required to unlock the ending.
- Reveal clue: choose location or hint; public once revealed, except private role cards.
- Regroup: notify players to meet by the library door (no forced teleport).
- Pause/resume and finish: optional countdown; no automatic loss for accessibility.
- Reset: clear scenario state and close the doors only after verifying players are back in the library; do not reset active rooms underneath them.

### Shared state design (future Photon integration)
Keep one network session code for the whole game and a location ID for each player (library/observatory). The host owns canonical scenario state: stage, role assignments, revealed clues, hint index, timer and completion. Private role information must be delivered only to its intended participant, not stored in a readable global broadcast. Shared environmental changes (door, drawer and clue discovery) need reliable replication; avatars can be interpolated from frequent pose updates. Existing group voice is sufficient during prototype play; per-location voice channels are a later enhancement. Use a distinct role/host authorization model before inviting strangers.

## Playtest observations
- Did all players see the opening doors at the same moment?
- Could they identify one another’s avatars and follow the stated locations?
- Could a remote player explain a clue to someone in the other room?
- Did late joiners see the same stage and revealed clues?
- Did any player feel stranded, motion sick, or confused by movement or the room transition?
- Did the clues support a unique explanation without the facilitator giving it away?
