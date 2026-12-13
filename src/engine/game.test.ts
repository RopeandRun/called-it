/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import pack from '../content/theories.json';
import {
  calledBy, cleanCode, countdown, crewTheories, isLocked, lockLine, nextReady, resultLabel, settled, splitFor, stampFor,
  tally, titles, type Pitch, type Player, type ResultMap, type Theory, type VoteMap,
} from './game';
import { hasBlockedWords } from './words';

const believe: Theory = { id: 'b1', cat: 'doom', type: 'believe', heat: 'some', title: 'B1' };
const believe2: Theory = { id: 'b2', cat: 'doom', type: 'believe', heat: 'some', title: 'B2' };
const pick: Theory = { id: 'p1', cat: 'doom', type: 'pick', heat: 'some', title: 'P1', options: ['A', 'B', 'C'] };
const players: Player[] = [
  { user_id: 'u1', name: 'Ana' },
  { user_id: 'u2', name: 'Ben' },
  { user_id: 'u3', name: 'Cy' },
];
const rev = (value: string) => ({ value, revealed: true, theory_id: '' });

test('lock: auto locks at lock_at, overrides win', () => {
  const at = '2026-12-20T00:00:00Z';
  const before = Date.parse(at) - 1;
  const after = Date.parse(at);
  assert.equal(isLocked({ lock_at: at, lock_mode: 'auto' }, before), false);
  assert.equal(isLocked({ lock_at: at, lock_mode: 'auto' }, after), true);
  assert.equal(isLocked({ lock_at: at, lock_mode: 'open' }, after + 1e9), false);
  assert.equal(isLocked({ lock_at: at, lock_mode: 'locked' }, before - 1e9), true);
  assert.equal(isLocked(null, after), false);
});

test('countdown formats like the spec', () => {
  const lock = '2026-12-20T00:00:00Z';
  const now = Date.parse(lock) - ((6 * 24 + 18) * 3600 + 16 * 60 + 30) * 1000;
  assert.equal(countdown(lock, now), '6d 18h 16m');
  assert.equal(countdown(lock, Date.parse(lock) - (3 * 3600 + 5 * 60) * 1000), '3h 05m');
  assert.equal(countdown(lock, Date.parse(lock) - 249_000), '4m 09s');
  assert.equal(countdown(lock, Date.parse(lock)), '');
  assert.equal(lockLine({ id: 'g', code: 'X', name: 'n', host_user_id: 'u', lock_at: lock, lock_mode: 'auto' }, now), 'Votes lock in 6d 18h 16m');
});

test('split counts believe and pick votes', () => {
  const votes: VoteMap = { u1: { b1: 'yes', p1: 'B' }, u2: { b1: 'no', p1: 'B' }, u3: { b1: 'yes', p1: 'A' } };
  assert.deepEqual(splitFor(believe, votes), { kind: 'believe', yes: 2, no: 1, total: 3 });
  assert.deepEqual(splitFor(pick, votes), { kind: 'pick', options: [{ option: 'B', count: 2 }, { option: 'A', count: 1 }], total: 3 });
  assert.deepEqual(splitFor(believe2, votes), { kind: 'believe', yes: 0, no: 0, total: 0 });
});

test('tally counts only revealed, settled theories the person voted on', () => {
  const votes: VoteMap = {
    u1: { b1: 'yes', b2: 'yes', p1: 'A' },
    u2: { b1: 'no', p1: 'B' },
    u3: {},
  };
  const results: ResultMap = {
    b1: rev('yes'),
    b2: rev('unclear'), // a mystery doesn't count
    p1: { theory_id: 'p1', value: 'A', revealed: false }, // not revealed yet
  };
  const theories = [believe, believe2, pick];
  assert.deepEqual(settled(theories, results).map((t) => t.id), ['b1']);
  const rows = tally(players, votes, theories, results);
  assert.deepEqual(rows.map((r) => [r.name, r.right, r.voted]), [['Ana', 1, 1], ['Cy', 0, 0], ['Ben', 0, 1]]);
  results.p1.revealed = true;
  const rows2 = tally(players, votes, theories, results);
  assert.deepEqual(rows2.map((r) => [r.name, r.right, r.voted]), [['Ana', 2, 2], ['Cy', 0, 0], ['Ben', 0, 2]]);
  assert.deepEqual(calledBy(pick, results, votes, players).map((p) => p.name), ['Ana']);
  assert.deepEqual(calledBy(believe2, results, votes, players), []);
});

test('titles: prophet, lone wolf, theorist, believer, skeptic; ties get none', () => {
  const crew: Theory = { id: 'pitch:x', cat: 'crew', type: 'believe', heat: 'crew', title: 'Mine', authorId: 'u2', author: 'Ben' };
  const theories = [believe, believe2, pick, crew];
  const votes: VoteMap = {
    u1: { b1: 'yes', b2: 'yes', p1: 'A', 'pitch:x': 'yes' },
    u2: { b1: 'yes', b2: 'no', p1: 'B', 'pitch:x': 'yes' },
    u3: { b1: 'no', b2: 'no', p1: 'C', 'pitch:x': 'no' },
  };
  const results: ResultMap = { b1: rev('yes'), b2: rev('yes'), p1: rev('A'), 'pitch:x': rev('yes') };
  const t = Object.fromEntries(titles(players, votes, theories, results).map((x) => [x.title, `${x.name}: ${x.detail}`]));
  assert.equal(t['The Prophet'], 'Ana: Called 4 theories');
  assert.equal(t['Lone Wolf'], 'Ana: Only one to call it 2x'); // b2 and p1
  assert.equal(t['Theorist'], 'Ben: 1 crew theory confirmed');
  assert.equal(t['True Believer'], 'Ana: Bought 3 theories');
  assert.equal(t['The Skeptic'], 'Cy: Shot down 3 theories');

  // Ties: nobody gets The Prophet.
  const tie = titles(players, { u1: { b1: 'yes' }, u2: { b1: 'yes' } }, [believe], { b1: rev('yes') });
  assert.equal(tie.find((x) => x.title === 'The Prophet'), undefined);
  // Before any reveal: only believer/skeptic can show.
  const early = titles(players, votes, theories, {});
  assert.deepEqual(early.map((x) => x.title).sort(), ['The Skeptic', 'True Believer']);
});

test('crew theories skip hidden pitches and hidden people', () => {
  const pitches: Pitch[] = [
    { id: 'a', user_id: 'u1', text: 'First', hidden: false, created_at: '2026-12-13T01:00:00Z' },
    { id: 'b', user_id: 'u2', text: 'Hidden by host', hidden: true, created_at: '2026-12-13T02:00:00Z' },
    { id: 'c', user_id: 'u3', text: 'Muted person', hidden: false, created_at: '2026-12-13T00:00:00Z' },
  ];
  const out = crewTheories(pitches, players, ['u3']);
  assert.deepEqual(out.map((t) => [t.id, t.author, t.type]), [['pitch:a', 'Ana', 'believe']]);
});

test('labels, stamps and next ready reveal', () => {
  assert.equal(resultLabel(believe, 'yes'), 'Confirmed');
  assert.equal(resultLabel(believe, 'no'), 'Busted');
  assert.equal(resultLabel(pick, 'unclear'), 'Still a mystery');
  assert.equal(stampFor(pick, 'A'), 'answered');
  assert.equal(stampFor(believe, 'no'), 'busted');
  const results: ResultMap = { b1: rev('yes'), p1: { theory_id: 'p1', value: 'A', revealed: false } };
  assert.equal(nextReady([believe, believe2, pick], results)?.id, 'p1');
});

test('codes and word filter', () => {
  assert.equal(cleanCode(' ab-c 2x9q '), 'ABC2X9');
  assert.equal(cleanCode('IOL01'), '');
  assert.equal(hasBlockedWords('what the fuuuu fucking'), true);
  assert.equal(hasBlockedWords('5h1t'), true);
  assert.equal(hasBlockedWords('Dickens wrote about Scunthorpe cocktails'), false);
});

test('content pack is intact: every theory valid, ids unique', () => {
  const ids = new Set<string>();
  const cats = new Set(pack.categories.map((c) => c.id));
  assert.equal(pack.theories.length, 32);
  for (const t of pack.theories as Theory[]) {
    assert.ok(/^[a-z0-9_]{1,60}$/.test(t.id), t.id);
    assert.ok(!ids.has(t.id), `duplicate ${t.id}`);
    ids.add(t.id);
    assert.ok(cats.has(t.cat), `${t.id} cat`);
    assert.ok(t.heat in pack.heatLevels, `${t.id} heat`);
    if (t.type === 'pick') assert.ok((t.options?.length ?? 0) >= 2, `${t.id} options`);
    else assert.equal(t.type, 'believe');
    for (const o of t.options ?? []) assert.ok(o.length <= 200 && o !== 'unclear');
  }
});
