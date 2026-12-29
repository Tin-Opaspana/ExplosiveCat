# API

How the screens talk to the server. Rules are in `RULES.md`; if they disagree, `RULES.md` wins.

- Connect a WebSocket to `/ws` on the same host. Every message is one JSON object with a `type`.
- The server decides everything. The client only asks, then draws the newest `state`.
- Player ids look like `p1`. Room codes are 5 characters; upper or lower case both work.

## Card ids

| id | Card |
|---|---|
| `peek` | ส่องไฟฉาย |
| `swap` | สลับลัง |
| `shortcut` | มุดใต้ถุน |
| `reverse` | หมุนชิงช้ากลับ |
| `recall` | ชนถาดหก |
| `cheese` | ปาชีส |
| `gulp` | หนูจั่วการ์ด |
| `boom` | พลุแตก (only ever appears in `peeked`) |

## Client to server

| Message | When |
|---|---|
| `{type:"create", name}` | Make a room. Names are cut to 16 characters |
| `{type:"join", room, name}` | Enter a room that has not started |
| `{type:"rejoin", room, token}` | Take your seat back after a disconnect |
| `{type:"start"}` | Host only. Needs 2-6 connected players; offline players are removed. Also starts a rematch |
| `{type:"play", card, target?}` | Your turn, phase `play`. `target` is a player id, for `recall`, `cheese` and `gulp` |
| `{type:"pass"}` | Your turn, phase `play`. Moves on to `draw` |
| `{type:"draw"}` | Your turn, phase `draw` |
| `{type:"shield"}` | Your turn, phase `boom`. Uses ร่มกันพลุ; the firework goes back and the whole deck is shuffled |
| `{type:"ping"}` | Any time. No reply. Keeps a free host awake while friends are still joining |
| `{type:"leave"}` | In the lobby or after a game |

## Server to client

| Message | Meaning |
|---|---|
| `{type:"joined", room, you, token}` | You have a seat. Keep `token` secret; it is needed for `rejoin` |
| `{type:"state", ...}` | Sent to everyone after every change. See below |
| `{type:"error", code, message}` | Request refused, nothing changed. `message` is Thai and can be shown |
| `{type:"left"}` | You left the room |
| `{type:"replaced"}` | Your seat was opened in another window |
| `{type:"closed", message}` | The room is gone |

### `state`

```
room      room code
you       your player id
players   [{id, name, connected, host}] in seat order
msLeft    milliseconds left in this phase, or null. Starts after the scene, so it can pass 30 s
lockMs    milliseconds until the current scene ends; moves before that get the error `busy`
game      null in the lobby, otherwise:
  phase         "play" | "draw" | "boom" | "over". "boom" means the current player drew
                พลุแตก and still has ร่มกันพลุ to use. If time runs out it is used for them
  turn          player id, or null when over
  direction     1 or -1
  deckCount     cards left to draw
  boomLeft      พลุแตก cards still in the deck
  discardTop    card id or null
  discardCount  number
  fromBottom    true if this turn draws from the bottom
  dizzy         true if the current player was spun by หมุนชิงช้ากลับ. Their turn
                starts in "draw" and they cannot play a card
  drawsLeft     cards the current player still has to draw this turn
  hand          your cards
  peeked        cards seen with ส่องไฟฉาย this turn, top first, or null.
                This is what you saw then; it does not change after a swap
  canPeek       whether ส่องไฟฉาย can be played now
  players       [{id, alive, owes, handCount}]. owes is 3 after หนูจั่วการ์ด, else 0. handCount includes ร่มกันพลุ
  shields       how many ร่มกันพลุ you hold. Nobody else is told. They are not listed in `hand`
                Screens show it as a card, but hand and handCount do not include it
  winners       player ids
  logCount      total events so far this game, to tell which log entries are new
  log           last 12 events:
                {type:"play", player, card, target?, lost?, dropped?}
                {type:"draw", player, card?}   card is "shield" only when you drew ร่มกันพลุ, else absent
                {type:"find", player, card}   started a turn with no cards and
                                              picked this up from the discard pile
                {type:"boom", player}     drew พลุแตก, still has a shield
                {type:"shield", player}   used it
                {type:"out", player}
                {type:"win", players}
```

Playing `peek` keeps the phase at `play` and does not reset the clock. Any other card moves to `draw`.
While the phase is `boom`, that one พลุแตก is in neither `deckCount` nor `boomLeft`.

## Run it

```
npm install
npm test
npm start      # http://localhost:3000, or set PORT
```
