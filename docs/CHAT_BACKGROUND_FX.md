# Moving effects on conversation backgrounds

Rain, water, mist, lamp flicker and the like, drawn over a conversation's background picture and under the
portrait. Effects belong to the picture: every conversation that shows a listed picture gets them, and no
mission file names them. An unlisted picture draws as a still, with no timer.

- Engine: `public/break_escape/js/minigames/person-chat/chat-background-fx.js`
- List: `chat-background-fx-catalogue.js`, beside it
- Tests: `node test/js/chat-background-fx.test.mjs` (reads the list, so run it after adding a line)

## Adding a picture

Add one line to `CHAT_FX`, keyed by the file name in lower case without its folder:

```js
'my_room.png': { rain: { area: [[0, 0], [400, 0], [400, 90], [0, 90]] }, flicker: { area: [40, 60, 50, 50], at: [65, 85] } },
```

Two pictures that are composed differently (say a plain and a `_blended` version) need their own areas.

## Areas

Coordinates are the picture's own pixels (0 to 400 for the usual 400x400 picture).

| Form | Meaning |
|---|---|
| `[x, y, w, h]` | a rectangle |
| `[[x, y], [x, y], [x, y], ...]` | a polygon |
| `[[x, y, w, h], ...]` | several rectangles, such as window panes (a list of polygons also works) |
| `'all'` | the whole picture; also the default when `area` is left out |

### Screen areas

Give `screen` one area for each monitor, covering its glass only. Leave out the bezels, the gaps between
monitors and anything standing in front (chair backs, a desk monitor). Each area scrolls its own band, clipped to
it, and a line stops at its area's edge, so nothing is drawn on a frame or a wall. A single rectangle round a bank
of screens would sweep one band across the gaps. The test "screens: one area per monitor" fails if two screen
areas touch.

## Kinds

A kind can take a list of specs, for example two lamps. Colours are picked from the picture; `colour: '#rrggbb'`
overrides them. `seed` changes the random pattern.

| Kind | What it draws | Options (defaults) |
|---|---|---|
| `water` | rows of the picture shift sideways, wave crests drift and fade, lamplight glints | `amp` shift in pixels (1), `band` rows that move together (2), `glints` (3 to 12, by size), `waves` crest density (1), `strength` crest and glint opacity, up to 3 (1), `crest` colour |
| `lightning` | the area brightens softly now and then, over about a second; set `area` to the sky, or `'all'` where no sky shows | `strength` 0 to 1 (0.45), `every` cycle in tenths of a second (250, at least 60) |
| `screen` | on each monitor: a steady glow, a faint lighter band of three rows scrolling down the glass, and short lines that light up and go out; band and lines are clipped to the monitor they start on | `strength` (0.5), `lines` count across all the areas (total area/220, 2 to 14) |
| `flicker` | a warm pool of light round a lamp, candle or fire that breathes in size and brightness | `at` centre `[x, y]` (middle of the area), `radius` (half the longer side), `strength` (0.6; the lodge lamps use 0.8 to 0.9), `fast` (false) |
| `mist` | a drifting band | `alpha` (0.14), `every` frames per pixel of drift (4), `dir` 1 or -1 (1) |
| `windowRain` | beads and runners on glass | `intensity` 0 to 1 (0.5) |
| `rain` | two depths of slanted rain, and splashes | `intensity` 0 to 1 (0.5), `slant` (-1/3), `ground` area for splashes (none), `splashes` count (by ground size; set it for thin ledges) |

Effects animate at 10 frames a second.

## Player settings

The effects follow the Display page of the game menu.

- **Atmosphere effects: Off** draws nothing.
- **Reduced** (also the default under the system's reduced-motion setting, and what the game drops to if it runs
  slowly) draws one still frame of `screen` only, with no timer. Turning reduced motion on during a conversation
  stops the movement within a tenth of a second.
- The switches below turn off the matching kind:

| Switch | Kind |
|---|---|
| Rain and spray | `rain` |
| Rain on windows | `windowRain` |
| Water foam | `water` |
| Lightning | `lightning` |
| Fog depth | `mist` |
| Screen light on faces | `screen` |
| Lamp flicker | `flicker` |

Apart from Lamp flicker, which is for conversation backgrounds only, these are the room effects' switches.

The menu lists a switch when the mission's rooms use that room effect, or when a conversation background the
player can meet uses it. The second is only partly known in advance, because ink can change the picture. So a
picture counts once it has been shown since the page loaded, or if the loaded scenario names it (a room's or
NPC's `chatBackground`). A picture set only by ink adds its switches after the player has first seen it. A switch
turned off earlier still applies in every mission.

Each picture is prepared once, when it loads. A setting change prepares only a kind not prepared before, and a
setting that changes nothing here (HUD size) does nothing.

Flicker moves between four lit levels, one step at a time, changing at most every half second (twice a second).

Animation also pauses while the browser tab is hidden.

## What the player sees

A chat shows only part of the picture, beside the speaker, so an effect must sit in that part. In picture pixels
of a 400x400 picture, with the parallax settled:

| Layout | NPC speaking | Player speaking |
|---|---|---|
| desktop (1280x720 window, 5x) | x142-398, y132-236 (the caption covers below ~236) | x2-258, y132-236 |
| upright phone (390x844, 3x) | x267-397, y107-264 | x3-133, y72-264 |
| sideways phone (844x390, 3x; caption column on the left) | x284-397, y135-265 | x172-285, y135-265 |

So the foot and the top of most pictures never show, and water or candles low in the picture go unseen. Put rain
`ground` on ledges inside the window (the terrace uses the lantern's cap and base). A picture with nothing that
moves inside the window is better left off the list (the lodge undercroft is a still). The test "every effect
shows in some part of the picture a chat leaves clear" fails for an effect with under 30 px in every clear
window.
