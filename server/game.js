// Game rules only: no network, no timers. RULES.md is the source of truth.
import { randomInt } from 'node:crypto';

export const COMMANDS = { peek: 10, swap: 8, shortcut: 8, reverse: 8, recall: 8, cheese: 3, gulp: 4 };
export const BOOM = 'boom';
export const SHIELD = 'shield';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
const HAND_SIZE = 3;
const PEEK_COUNT = 2;
const GULP_COUNT = 3;
const NEEDS_TARGET = ['recall', 'cheese', 'gulp'];

export class RuleError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function shuffle(cards, rand = randomInt) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

// rand(n) returns an integer from 0 to n-1. Tests pass their own.
export function createGame(playerIds, rand = randomInt) {
  const n = playerIds.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) {
    throw new RuleError('player_count', 'ต้องมีผู้เล่น 2–6 คน');
  }
  const commands = Object.entries(COMMANDS)
    .flatMap(([card, count]) => Array(count).fill(card));
  shuffle(commands, rand);
  const players = playerIds.map((id) => ({ id, hand: commands.splice(0, HAND_SIZE), alive: true, shield: 1, owes: 0 }));
  // deck[0] is the top card.
  const deck = shuffle([...commands, ...Array(n - 1).fill(BOOM), ...Array(Math.ceil(n / 2)).fill(SHIELD)], rand);
  const game = {
    players, deck, rand,
    discard: [],
    turn: rand(n),
    direction: 1,
    phase: 'play', // play -> draw -> (boom, if a shield can save you) -> next player ... -> over
    spin: false, // หมุนชิงช้ากลับ was used, so the next player will be dizzy
    dizzy: false, // the current player may only draw
    drawsLeft: 1, // cards the current player still has to draw
    winners: [],
    log: [],
  };
  resetTurn(game);
  return game;
}

function resetTurn(game) {
  game.dizzy = game.spin;
  game.spin = false;
  game.phase = game.dizzy ? 'draw' : 'play';
  game.peeked = null;
  game.fromBottom = false;
  const me = currentPlayer(game);
  game.drawsLeft = me.owes || 1;
  me.owes = 0;
  if (!me.hand.length && game.discard.length) {
    const [card] = game.discard.splice(game.rand(game.discard.length), 1);
    if (card === SHIELD) me.shield++;
    else me.hand.push(card);
    game.log.push({ type: 'find', player: me.id, card });
  }
}

const alive = (game) => game.players.filter((p) => p.alive);
export const currentPlayer = (game) => game.players[game.turn];

function requireTurn(game, id, phase) {
  if (game.phase === 'over') throw new RuleError('game_over', 'เกมจบแล้ว');
  if (currentPlayer(game).id !== id) throw new RuleError('not_your_turn', 'ยังไม่ถึงตาของคุณ');
  if (game.phase !== phase) throw new RuleError('wrong_phase', 'ทำสิ่งนี้ในช่วงนี้ไม่ได้');
}

export function play(game, id, card, targetId) {
  requireTurn(game, id, 'play');
  const me = currentPlayer(game);
  const index = me.hand.indexOf(card);
  if (index < 0) throw new RuleError('no_card', 'คุณไม่มีไพ่ใบนี้');
  if (card === 'peek' && game.peeked) {
    throw new RuleError('second_peek', 'ใช้ส่องไฟฉายได้ครั้งเดียวต่อตา');
  }
  let target;
  if (NEEDS_TARGET.includes(card)) {
    target = game.players.find((p) => p.id === targetId && p.alive && p.id !== id);
    if (!target) throw new RuleError('bad_target', 'ต้องเลือกผู้เล่นอื่นที่ยังอยู่');
  }

  // Everything is valid from here on, so the card is spent even if it does nothing.
  me.hand.splice(index, 1);
  game.discard.push(card);
  const entry = { type: 'play', player: id, card };
  if (target) entry.target = target.id;

  if (card === 'peek') {
    game.peeked = game.deck.slice(0, PEEK_COUNT);
  } else if (card === 'swap') {
    if (game.deck.length >= 2) [game.deck[0], game.deck[1]] = [game.deck[1], game.deck[0]];
  } else if (card === 'shortcut') {
    game.fromBottom = true;
  } else if (card === 'reverse') {
    game.direction *= -1;
    game.spin = true;
  } else if (card === 'recall') {
    entry.lost = null;
    const held = target.hand.length + target.shield;
    if (held) {
      // Umbrellas are as likely to fall as any other card.
      const i = game.rand(held);
      if (i < target.hand.length) [entry.lost] = target.hand.splice(i, 1);
      else {
        target.shield--;
        entry.lost = SHIELD;
      }
      game.discard.push(entry.lost);
    }
  }
  if (card === 'cheese') {
    entry.dropped = [...target.hand.splice(0), ...Array(target.shield).fill(SHIELD)];
    target.shield = 0;
    game.discard.push(...entry.dropped);
  } else if (card === 'gulp') {
    target.owes = GULP_COUNT; // using it twice on one rat does not add up
  }
  game.log.push(entry);
  if (card !== 'peek') game.phase = 'draw';
}

export function pass(game, id) {
  requireTurn(game, id, 'play');
  game.phase = 'draw';
}

export function draw(game, id) {
  requireTurn(game, id, 'draw');
  const me = currentPlayer(game);
  if (!game.deck.length) {
    // Cannot happen with a normal deck, but RULES.md defines it.
    const fewest = Math.min(...alive(game).map((p) => p.hand.length));
    finish(game, alive(game).filter((p) => p.hand.length === fewest));
    return;
  }
  const card = game.fromBottom ? game.deck.pop() : game.deck.shift();
  if (card === BOOM && me.shield) {
    // The firework is out of the deck until the player opens the umbrella.
    game.phase = 'boom';
    game.log.push({ type: 'boom', player: id });
    return;
  }
  if (card === BOOM) {
    me.alive = false;
    me.hand = [];
    game.log.push({ type: 'out', player: id });
    if (alive(game).length === 1) {
      finish(game, alive(game));
      return;
    }
  } else {
    const entry = { type: 'draw', player: id };
    if (card === SHIELD) {
      // Umbrellas are counted apart from the hand, because they cannot be played on a turn.
      me.shield++;
      entry.card = SHIELD;
    } else me.hand.push(card);
    game.log.push(entry);
    if (--game.drawsLeft > 0) return;
  }
  nextTurn(game);
}

// Use ร่มกันพลุ: the firework goes back and the whole deck is shuffled.
export function shield(game, id) {
  requireTurn(game, id, 'boom');
  currentPlayer(game).shield--;
  game.deck.push(BOOM);
  shuffle(game.deck, game.rand);
  game.log.push({ type: 'shield', player: id });
  nextTurn(game);
}

function nextTurn(game) {
  const n = game.players.length;
  do game.turn = (game.turn + game.direction + n) % n;
  while (!game.players[game.turn].alive);
  resetTurn(game);
}

function finish(game, winners) {
  game.phase = 'over';
  game.winners = winners.map((p) => p.id);
  game.log.push({ type: 'win', players: game.winners });
}

// What the server does when the 30 seconds run out.
export function timeout(game) {
  if (game.phase === 'over') return;
  const { id } = currentPlayer(game);
  if (game.phase === 'play') pass(game, id);
  else if (game.phase === 'boom') shield(game, id);
  else draw(game, id);
}

// The only thing a client may see. Never send the game object itself.
export function viewFor(game, id) {
  const me = game.players.find((p) => p.id === id);
  const myTurn = game.phase !== 'over' && currentPlayer(game).id === id;
  return {
    phase: game.phase,
    turn: game.phase === 'over' ? null : currentPlayer(game).id,
    direction: game.direction,
    deckCount: game.deck.length,
    boomLeft: game.deck.filter((c) => c === BOOM).length,
    discardTop: game.discard.at(-1) ?? null,
    discardCount: game.discard.length,
    fromBottom: game.fromBottom,
    dizzy: game.dizzy,
    drawsLeft: game.drawsLeft,
    hand: me ? [...me.hand] : [],
    shields: me?.shield ?? 0,
    peeked: myTurn && game.peeked ? [...game.peeked] : null,
    canPeek: myTurn && game.phase === 'play' && !game.peeked,
    players: game.players.map((p) => ({ id: p.id, alive: p.alive, owes: p.owes, handCount: p.hand.length + p.shield })),
    winners: game.winners,
    logCount: game.log.length,
    // Only the player who drew an umbrella may know it.
    log: game.log.slice(-12).map((e) => (e.type === 'draw' && e.player !== id ? { type: 'draw', player: e.player } : e)),
  };
}
