import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../server/game.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const count = (cards, card) => cards.filter((c) => c === card).length;

// A small fixed position. Player 1 to move.
function setup({ n = 3, hands = [], deck, shields = false }) {
  const game = g.createGame(ids(n));
  game.turn = 0;
  game.players.forEach((p, i) => { p.hand = [...(hands[i] ?? [])]; p.shield = Number(shields); });
  game.deck = [...deck];
  return game;
}
const code = (c) => (e) => e.code === c;

test('deck sizes follow RULES.md for 2-6 players', () => {
  for (let n = 2; n <= 6; n++) {
    const game = g.createGame(ids(n));
    const all = [...game.deck, ...game.players.flatMap((p) => p.hand)];
    assert.equal(all.length, 49 + n - 1 + Math.ceil(n / 2));
    assert.equal(count(game.deck, 'shield'), Math.ceil(n / 2));
    assert.equal(count(game.deck, 'boom'), n - 1);
    assert.equal(count(all, 'reverse'), 8);
    assert.ok(game.players.every((p) => p.hand.length === 3 && !p.hand.includes('boom') && !p.hand.includes('shield') && p.shield === 1));
  }
  assert.throws(() => g.createGame(ids(1)), code('player_count'));
  assert.throws(() => g.createGame(ids(7)), code('player_count'));
});

test('peek shows two cards and allows one more card, but not a second peek', () => {
  const game = setup({ hands: [['peek', 'peek', 'swap']], deck: ['boom', 'recall', 'swap'] });
  g.play(game, 'p1', 'peek');
  assert.deepEqual(g.viewFor(game, 'p1').peeked, ['boom', 'recall']);
  assert.equal(g.viewFor(game, 'p2').peeked, null);
  assert.throws(() => g.play(game, 'p1', 'peek'), code('second_peek'));
  g.play(game, 'p1', 'swap');
  assert.throws(() => g.play(game, 'p1', 'peek'), code('wrong_phase'));
  g.draw(game, 'p1');
  assert.deepEqual(game.players[0].hand, ['peek', 'recall']);
  assert.equal(game.deck[0], 'boom');
});

test('shortcut draws from the bottom for this turn only', () => {
  const game = setup({ hands: [['shortcut']], deck: ['boom', 'swap', 'peek'] });
  g.play(game, 'p1', 'shortcut');
  g.draw(game, 'p1');
  assert.deepEqual(game.players[0].hand, ['peek']);
  assert.equal(game.fromBottom, false);
});

test('reverse changes who goes next', () => {
  const game = setup({ hands: [['reverse']], deck: ['swap', 'swap'] });
  g.play(game, 'p1', 'reverse');
  g.draw(game, 'p1');
  assert.equal(g.currentPlayer(game).id, 'p3');
});

test('reverse makes the next player dizzy for one turn', () => {
  const game = setup({ n: 2, hands: [['reverse', 'swap'], ['swap']], deck: ['peek', 'peek', 'peek', 'peek'] });
  g.play(game, 'p1', 'reverse');
  assert.equal(g.viewFor(game, 'p1').dizzy, false);
  g.draw(game, 'p1');
  assert.equal(g.currentPlayer(game).id, 'p2');
  assert.equal(g.viewFor(game, 'p2').dizzy, true);
  assert.throws(() => g.play(game, 'p2', 'swap'), code('wrong_phase'));
  g.draw(game, 'p2');
  assert.equal(game.phase, 'play');
  assert.equal(game.dizzy, false);
});

test('an empty hand picks up one discarded card at the start of a turn', () => {
  const game = setup({ hands: [['swap'], [], ['peek']], deck: ['peek', 'recall', 'peek'] });
  g.play(game, 'p1', 'swap');
  g.draw(game, 'p1');
  assert.deepEqual(game.players[1].hand, ['swap']);
  assert.deepEqual(game.discard, []);
  assert.deepEqual(game.log.at(-1), { type: 'find', player: 'p2', card: 'swap' });
  assert.equal(game.phase, 'play');
});

test('recall discards one card, and is spent on an empty hand', () => {
  const game = setup({ hands: [['recall'], ['peek'], []], deck: ['swap', 'swap'] });
  g.play(game, 'p1', 'recall', 'p2');
  assert.deepEqual(game.discard, ['recall', 'peek']);
  assert.equal(game.players[1].hand.length, 0);

  const empty = setup({ hands: [['recall']], deck: ['swap'] });
  g.play(empty, 'p1', 'recall', 'p2');
  assert.deepEqual(empty.discard, ['recall']);
});

test('a bad target costs nothing', () => {
  const game = setup({ hands: [['recall']], deck: ['swap'] });
  for (const target of ['p1', 'nobody', undefined]) {
    assert.throws(() => g.play(game, 'p1', 'recall', target), code('bad_target'));
  }
  assert.deepEqual(game.players[0].hand, ['recall']);
});

test('drawing boom knocks out, skips the seat, and the last player wins', () => {
  const game = setup({ hands: [['swap']], deck: ['boom', 'peek', 'peek', 'boom'] });
  g.pass(game, 'p1');
  g.draw(game, 'p1');
  assert.equal(game.players[0].alive, false);
  assert.equal(game.players[0].hand.length, 0);
  for (const id of ['p2', 'p3']) { g.pass(game, id); g.draw(game, id); }
  assert.equal(g.currentPlayer(game).id, 'p2');
  g.pass(game, 'p2');
  g.draw(game, 'p2');
  assert.deepEqual(game.winners, ['p3']);
  assert.throws(() => g.draw(game, 'p3'), code('game_over'));
});

test('a shield saves you once, then the whole deck is shuffled', () => {
  const game = setup({ hands: [['peek']], deck: ['boom', 'swap', 'recall', 'reverse', 'boom'], shields: true });
  assert.throws(() => g.shield(game, 'p1'), code('wrong_phase'));
  g.pass(game, 'p1');
  g.draw(game, 'p1');
  assert.equal(game.phase, 'boom');
  assert.equal(game.players[0].alive, true);
  assert.throws(() => g.shield(game, 'p2'), code('not_your_turn'));
  assert.throws(() => g.draw(game, 'p1'), code('wrong_phase'));
  game.rand = () => 0; // a known shuffle, to prove the whole deck moves
  g.shield(game, 'p1');
  assert.deepEqual(game.deck, ['recall', 'reverse', 'boom', 'boom', 'swap']);
  assert.deepEqual(game.players[0].hand, ['peek']);
  assert.equal(g.viewFor(game, 'p1').shields, 0);
  assert.equal(g.currentPlayer(game).id, 'p2');

  game.turn = 0;
  game.deck = ['boom', 'swap', 'boom'];
  g.pass(game, 'p1');
  g.draw(game, 'p1');
  assert.equal(game.players[0].alive, false);
});

test('running out of time opens the shield for you', () => {
  const game = setup({ deck: ['boom', 'swap', 'boom'], shields: true });
  for (let i = 0; i < 3; i++) g.timeout(game);
  assert.equal(game.players[0].alive, true);
  assert.equal(game.players[0].shield, 0);
  assert.equal(count(game.deck, 'boom'), 2);
});

test('an empty deck gives a shared win to the smallest hands', () => {
  const game = setup({ hands: [['peek'], ['peek'], ['peek', 'swap']], deck: [] });
  g.pass(game, 'p1');
  g.draw(game, 'p1');
  assert.deepEqual(game.winners, ['p1', 'p2']);
});

test('wrong player and wrong phase are refused', () => {
  const game = setup({ hands: [['swap'], ['swap']], deck: ['swap', 'swap'] });
  assert.throws(() => g.play(game, 'p2', 'swap'), code('not_your_turn'));
  assert.throws(() => g.draw(game, 'p1'), code('wrong_phase'));
  assert.throws(() => g.play(game, 'p1', 'boom'), code('no_card'));
});

test('views never reveal other hands or the deck', () => {
  const game = setup({ hands: [['swap'], ['recall', 'recall']], deck: ['boom', 'shortcut'] });
  const text = JSON.stringify(g.viewFor(game, 'p1'));
  assert.ok(!text.includes('recall') && !text.includes('shortcut') && !text.includes('"boom"'));
  assert.equal(g.viewFor(game, 'p1').players[1].handCount, 2);
});

test('3000 random games always end with exactly one winner', () => {
  const pick = (n) => Math.floor(Math.random() * n);
  for (let i = 0; i < 3000; i++) {
    const game = g.createGame(ids(2 + (i % 5)));
    let steps = 0;
    while (game.phase !== 'over') {
      assert.ok(++steps < 500);
      const me = g.currentPlayer(game);
      const options = me.hand.filter((c) => !(c === 'peek' && game.peeked));
      if (game.phase === 'play' && options.length && pick(2)) {
        const others = game.players.filter((p) => p.alive && p !== me);
        g.play(game, me.id, options[pick(options.length)], others[pick(others.length)].id);
      } else g.timeout(game);
    }
    assert.equal(game.winners.length, 1);
  }
});

test('cheese drops every card, umbrellas too, and one may be picked up again', () => {
  const game = setup({ hands: [['cheese'], ['peek', 'swap']], deck: ['swap', 'swap', 'swap'], shields: true });
  assert.throws(() => g.play(game, 'p1', 'cheese', 'p1'), code('bad_target'));
  g.play(game, 'p1', 'cheese', 'p2');
  assert.deepEqual(game.players[1].hand, []);
  assert.equal(game.players[1].shield, 0);
  assert.deepEqual(game.discard, ['cheese', 'peek', 'swap', 'shield']);
  assert.deepEqual(game.log.at(-1).dropped, ['peek', 'swap', 'shield']);
  game.rand = () => 3;
  g.draw(game, 'p1');
  assert.deepEqual(game.players[1].hand, []);
  assert.equal(g.viewFor(game, 'p2').shields, 1);
  assert.equal(game.log.at(-1).card, 'shield');
});

test('gulp makes the target draw three on their next turn only', () => {
  const game = setup({ n: 2, hands: [['gulp', 'gulp', 'peek'], ['swap']], deck: Array(12).fill('peek') });
  g.play(game, 'p1', 'gulp', 'p2');
  assert.equal(g.viewFor(game, 'p2').players[1].owes, 3);
  g.draw(game, 'p1');
  assert.equal(game.phase, 'play');
  g.play(game, 'p2', 'swap');
  for (const left of [2, 1]) {
    g.draw(game, 'p2');
    assert.equal(g.currentPlayer(game).id, 'p2');
    assert.equal(game.drawsLeft, left);
  }
  g.draw(game, 'p2');
  assert.equal(game.players[1].hand.length, 3);
  assert.equal(g.currentPlayer(game).id, 'p1');
  assert.equal(game.drawsLeft, 1);
});

test('a shield ends a triple draw early', () => {
  const game = setup({ n: 2, hands: [['gulp', 'peek'], ['peek']], deck: ['swap', 'peek', 'boom', 'peek', 'peek'], shields: true });
  g.play(game, 'p1', 'gulp', 'p2');
  g.draw(game, 'p1');
  g.pass(game, 'p2');
  g.draw(game, 'p2');
  g.draw(game, 'p2');
  assert.equal(game.phase, 'boom');
  g.shield(game, 'p2');
  assert.equal(g.currentPlayer(game).id, 'p1');
  assert.equal(game.drawsLeft, 1);
});

test('umbrellas drawn from the deck add up, and only their owner knows', () => {
  const game = setup({ n: 2, hands: [['peek'], ['cheese']], deck: ['shield', 'swap', 'boom', 'boom', 'peek'], shields: true });
  g.pass(game, 'p1');
  g.draw(game, 'p1');
  assert.deepEqual(game.players[0].hand, ['peek']);
  assert.equal(game.players[0].shield, 2);
  assert.deepEqual(game.log.at(-1), { type: 'draw', player: 'p1', card: 'shield' });
  assert.equal(g.viewFor(game, 'p1').log.at(-1).card, 'shield');
  assert.ok(!JSON.stringify(g.viewFor(game, 'p2').log).includes('shield'));
  assert.equal(g.viewFor(game, 'p2').players[0].handCount, 3);
  g.pass(game, 'p2');
  g.draw(game, 'p2');
  g.pass(game, 'p1');
  g.draw(game, 'p1');
  g.shield(game, 'p1');
  assert.equal(game.players[0].shield, 1);
  assert.equal(count(game.deck, 'boom'), 2);
});

test('the tray can knock away an umbrella as easily as any other card', () => {
  const game = setup({ hands: [['recall', 'recall'], ['peek']], deck: ['swap', 'swap', 'swap'], shields: true });
  game.rand = (n) => n - 1; // the last card held: the umbrella
  g.play(game, 'p1', 'recall', 'p2');
  assert.equal(game.log.at(-1).lost, 'shield');
  assert.equal(game.players[1].shield, 0);
  assert.deepEqual(game.players[1].hand, ['peek']);
  assert.equal(game.discard.at(-1), 'shield');

  const only = setup({ hands: [['recall'], []], deck: ['swap'], shields: true });
  g.play(only, 'p1', 'recall', 'p2');
  assert.equal(only.log.at(-1).lost, 'shield');
});
