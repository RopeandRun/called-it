// Pure game logic: no React, no network. Unit tested in game.test.ts.
// This is not a betting or points game. The only tally is "theories called".

export type TheoryType = 'believe' | 'pick';
export type Heat = 'strong' | 'some' | 'rumor' | 'longshot' | 'denied' | 'crew';

export type Theory = {
  id: string;
  cat: string;
  type: TheoryType;
  heat: Heat;
  title: string;
  theory?: string;
  evidence?: string[];
  options?: string[];
  /** Crew pitches only. */
  pitchId?: string;
  authorId?: string;
  author?: string;
};

export type Pack = {
  pack: string;
  lockAt: string;
  lockLabel: string;
  heatLevels: Record<string, string>;
  categories: { id: string; title: string }[];
  theories: Theory[];
};

export type LockMode = 'auto' | 'open' | 'locked';
export type Group = { id: string; code: string; name: string; host_user_id: string; lock_at: string; lock_mode: LockMode };
export type Player = { user_id: string; name: string; created_at?: string };
export type Pitch = { id: string; user_id: string; text: string; hidden: boolean; created_at: string };
export type Result = { theory_id: string; value: string; revealed: boolean; revealed_at?: string | null };
/** userId -> theoryId -> value */
export type VoteMap = Record<string, Record<string, string>>;

export const YES = 'yes';
export const NO = 'no';
export const UNCLEAR = 'unclear';
export const MAX_PITCHES = 3;
export const MAX_PITCH_LEN = 160;
export const MAX_NAME_LEN = 24;

// ---------------------------------------------------------------- lock

export function isLocked(g: Pick<Group, 'lock_at' | 'lock_mode'> | null | undefined, now: number): boolean {
  if (!g) return false;
  if (g.lock_mode === 'locked') return true;
  if (g.lock_mode === 'open') return false;
  return now >= Date.parse(g.lock_at);
}

/** "6d 18h 16m", "3h 05m", "4m 09s". Empty once it's time. */
export function countdown(lockAt: string, now: number): string {
  const ms = Date.parse(lockAt) - now;
  if (ms <= 0) return '';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m ${String(sec).padStart(2, '0')}s`;
}

export function lockLine(g: Group | null, now: number): string {
  if (!g) return '';
  if (g.lock_mode === 'locked') return 'Votes locked';
  if (g.lock_mode === 'open') return 'Voting open (host override)';
  const left = countdown(g.lock_at, now);
  return left ? `Votes lock in ${left}` : 'Votes locked';
}

// ---------------------------------------------------------------- theories

export const pitchTheoryId = (pitchId: string) => `pitch:${pitchId}`;

/** Crew pitches as believe-type theories, oldest first, minus hidden ones and people this phone hid. */
export function crewTheories(pitches: Pitch[], players: Player[], hiddenAuthors: string[] = []): Theory[] {
  const names = new Map(players.map((p) => [p.user_id, p.name]));
  return [...pitches]
    .filter((p) => !p.hidden && !hiddenAuthors.includes(p.user_id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((p) => ({
      id: pitchTheoryId(p.id),
      cat: 'crew',
      type: 'believe' as const,
      heat: 'crew' as const,
      title: p.text,
      pitchId: p.id,
      authorId: p.user_id,
      author: names.get(p.user_id) ?? 'Someone who left',
    }));
}

export function resultLabel(t: Theory, value: string): string {
  if (value === UNCLEAR) return 'Still a mystery';
  if (t.type === 'believe') return value === YES ? 'Confirmed' : 'Busted';
  return value;
}

export type StampKind = 'confirmed' | 'busted' | 'mystery' | 'answered';
export function stampFor(t: Theory, value: string): StampKind {
  if (value === UNCLEAR) return 'mystery';
  if (t.type === 'pick') return 'answered';
  return value === YES ? 'confirmed' : 'busted';
}

export function voteLabel(t: Theory, value: string): string {
  if (t.type === 'believe') return value === YES ? 'Buying it' : value === NO ? 'Not buying it' : value;
  return value;
}

// ---------------------------------------------------------------- split (after lock)

export type BelieveSplit = { kind: 'believe'; yes: number; no: number; total: number };
export type PickSplit = { kind: 'pick'; options: { option: string; count: number }[]; total: number };

export function splitFor(t: Theory, votes: VoteMap): BelieveSplit | PickSplit {
  const values = Object.values(votes)
    .map((v) => v[t.id])
    .filter((v): v is string => v != null);
  if (t.type === 'believe') {
    const yes = values.filter((v) => v === YES).length;
    const no = values.filter((v) => v === NO).length;
    return { kind: 'believe', yes, no, total: yes + no };
  }
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const order = t.options ?? [];
  const options = [...counts.entries()]
    .map(([option, count]) => ({ option, count }))
    .sort((a, b) => b.count - a.count || order.indexOf(a.option) - order.indexOf(b.option));
  return { kind: 'pick', options, total: values.length };
}

// ---------------------------------------------------------------- results and tally

export type ResultMap = Record<string, Result>;

export const revealedValue = (results: ResultMap, id: string): string | undefined =>
  results[id]?.revealed ? results[id].value : undefined;

/** Revealed theories with a real answer (not "Still a mystery"). These are the ones that count. */
export function settled(theories: Theory[], results: ResultMap): Theory[] {
  return theories.filter((t) => {
    const r = revealedValue(results, t.id);
    return r != null && r !== UNCLEAR;
  });
}

export function calledBy(t: Theory, results: ResultMap, votes: VoteMap, players: Player[]): Player[] {
  const r = revealedValue(results, t.id);
  if (r == null || r === UNCLEAR) return [];
  return players.filter((p) => votes[p.user_id]?.[t.id] === r);
}

export type TallyRow = { user_id: string; name: string; right: number; voted: number };

/** "Who called it": count of settled theories called, out of the settled ones they voted on. */
export function tally(players: Player[], votes: VoteMap, theories: Theory[], results: ResultMap): TallyRow[] {
  const sc = settled(theories, results);
  return players
    .map((p) => {
      let right = 0;
      let voted = 0;
      for (const t of sc) {
        const v = votes[p.user_id]?.[t.id];
        if (v == null) continue;
        voted++;
        if (v === results[t.id].value) right++;
      }
      return { user_id: p.user_id, name: p.name, right, voted };
    })
    .sort((a, b) => b.right - a.right || a.voted - b.voted || a.name.localeCompare(b.name));
}

export type Title = { title: string; name: string; user_id: string; detail: string };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function top<T extends { n: number }>(rows: T[]): T | undefined {
  const best = [...rows].sort((a, b) => b.n - a.n)[0];
  if (!best || best.n === 0) return undefined;
  // A tie for first gets no title; nobody wins a coin flip.
  if (rows.filter((r) => r.n === best.n).length > 1) return undefined;
  return best;
}

/**
 * Titles: The Prophet (most called), Lone Wolf (only one to call a theory, most times),
 * Theorist (most own pitches confirmed), True Believer (most "Buying it"), The Skeptic (most "Not buying it").
 * Ties get no title.
 */
export function titles(players: Player[], votes: VoteMap, theories: Theory[], results: ResultMap): Title[] {
  const out: Title[] = [];
  const sc = settled(theories, results);
  const by = (p: Player, n: number) => ({ p, n });
  const push = (title: string, row: { p: Player; n: number } | undefined, detail: (n: number) => string) => {
    if (row) out.push({ title, name: row.p.name, user_id: row.p.user_id, detail: detail(row.n) });
  };
  if (sc.length) {
    const rows = tally(players, votes, theories, results);
    push('The Prophet', top(rows.map((r) => by(players.find((p) => p.user_id === r.user_id)!, r.right))), (n) =>
      `Called ${plural(n, 'theory', 'theories')}`,
    );
    push(
      'Lone Wolf',
      top(players.map((p) => by(p, sc.filter((t) => {
        const right = calledBy(t, results, votes, players);
        return right.length === 1 && right[0].user_id === p.user_id;
      }).length))),
      (n) => `Only one to call it ${n}x`,
    );
    push(
      'Theorist',
      top(players.map((p) => by(p, sc.filter((t) => t.authorId === p.user_id && results[t.id].value === YES).length))),
      (n) => `${plural(n, 'crew theory', 'crew theories')} confirmed`,
    );
  }
  const believeIds = theories.filter((t) => t.type === 'believe').map((t) => t.id);
  const count = (p: Player, v: string) => believeIds.filter((id) => votes[p.user_id]?.[id] === v).length;
  push('True Believer', top(players.map((p) => by(p, count(p, YES)))), (n) => `Bought ${plural(n, 'theory', 'theories')}`);
  push('The Skeptic', top(players.map((p) => by(p, count(p, NO)))), (n) => `Shot down ${plural(n, 'theory', 'theories')}`);
  return out;
}

/** The next theory the host has set a result for but not revealed, in list order. */
export function nextReady(theories: Theory[], results: ResultMap): Theory | undefined {
  return theories.find((t) => results[t.id] && !results[t.id].revealed);
}

/** Valid group code: 6 characters, no ambiguous letters (I, L, O, 0, 1). */
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function cleanCode(raw: string): string {
  return raw
    .toUpperCase()
    .split('')
    .filter((c) => CODE_CHARS.includes(c))
    .join('')
    .slice(0, 6);
}
