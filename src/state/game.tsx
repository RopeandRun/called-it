// Everything the screens need about the current group, kept fresh with Supabase Realtime
// (plus a slow poll as a backup). The theory pack itself ships in the app (src/content).
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import packJson from '../content/theories.json';
import {
  crewTheories, isLocked, MAX_PITCHES, pitchTheoryId, type Group, type LockMode, type Pack, type Pitch, type Player,
  type Result, type ResultMap, type Theory, type VoteMap,
} from '../engine/game';
import { supabase } from './backend';

export const PACK = packJson as Pack;
export const BASE_THEORIES = PACK.theories;

const GROUP_KEY = 'calledit.group';
const HIDDEN_KEY = 'calledit.hiddenAuthors';
const CACHE_KEY = 'calledit.cache';

export type Report = { id: string; pitch_id: string; reporter_id: string; created_at: string };

type Snapshot = {
  group: Group | null;
  players: Player[];
  votes: VoteMap;
  counts: Record<string, number>;
  pitches: Pitch[];
  results: ResultMap;
  reports: Report[];
};
const EMPTY: Snapshot = { group: null, players: [], votes: {}, counts: {}, pitches: [], results: {}, reports: [] };

type Game = Snapshot & {
  ready: boolean;
  uid: string | null;
  groupId: string | null;
  isHost: boolean;
  me: Player | undefined;
  myVotes: Record<string, string>;
  crew: Theory[];
  allTheories: Theory[];
  hiddenAuthors: string[];
  offline: boolean;
  reveal: Theory | null;
  dismissReveal: () => void;
  refresh: () => Promise<void>;
  createGroup: (playerName: string, groupName: string) => Promise<void>;
  joinGroup: (playerName: string, code: string) => Promise<void>;
  vote: (theoryId: string, value: string | null) => Promise<void>;
  pitch: (text: string) => Promise<void>;
  deletePitch: (pitchId: string) => Promise<void>;
  report: (pitchId: string) => Promise<void>;
  hideAuthor: (userId: string) => Promise<void>;
  rename: (name: string) => Promise<void>;
  leave: () => Promise<void>;
  deleteMyData: () => Promise<void>;
  setLockMode: (mode: LockMode) => Promise<void>;
  setResult: (theoryId: string, value: string | null) => Promise<void>;
  setRevealed: (theoryId: string, revealed: boolean) => Promise<void>;
  removePitch: (pitchId: string) => Promise<void>;
};

const Ctx = createContext<Game | null>(null);

export function useGame(): Game {
  const g = useContext(Ctx);
  if (!g) throw new Error('useGame outside GameProvider');
  return g;
}

/** Re-renders every `ms` so countdowns and the lock flip on time. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function useLocked(): boolean {
  const { group } = useGame();
  const now = useNow(1000);
  return isLocked(group, now);
}

async function ensureSignedIn(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) return data.session.user.id;
  const { data: d, error } = await supabase.auth.signInAnonymously();
  if (error || !d.user) throw error ?? new Error('Could not sign in');
  return d.user.id;
}

function fail(error: unknown): never {
  throw error;
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [snap, setSnap] = useState<Snapshot>(EMPTY);
  const [hiddenAuthors, setHiddenAuthors] = useState<string[]>([]);
  const [offline, setOffline] = useState(false);
  const [revealQueue, setRevealQueue] = useState<string[]>([]);
  const seenRevealed = useRef<Set<string> | null>(null);
  const groupIdRef = useRef<string | null>(null);
  groupIdRef.current = groupId;

  // ---- start up: session, saved group, cached snapshot for offline reading
  useEffect(() => {
    (async () => {
      try {
        const [{ data }, gid, hidden, cache] = await Promise.all([
          supabase.auth.getSession(),
          AsyncStorage.getItem(GROUP_KEY),
          AsyncStorage.getItem(HIDDEN_KEY),
          AsyncStorage.getItem(CACHE_KEY),
        ]);
        const id = data.session?.user?.id ?? null;
        setUid(id);
        if (hidden) setHiddenAuthors(JSON.parse(hidden));
        if (gid && id) {
          setGroupId(gid);
          if (cache) {
            const c = JSON.parse(cache) as Snapshot;
            if (c.group?.id === gid) {
              setSnap(c);
              seenRevealed.current = new Set(Object.values(c.results).filter((r) => r.revealed).map((r) => r.theory_id));
            }
          }
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const clearGroup = useCallback(async () => {
    await AsyncStorage.multiRemove([GROUP_KEY, CACHE_KEY]);
    seenRevealed.current = null;
    setRevealQueue([]);
    setSnap(EMPTY);
    setGroupId(null);
  }, []);

  // ---- load everything for the group
  const refresh = useCallback(async () => {
    const gid = groupIdRef.current;
    if (!gid) return;
    try {
      const [g, players, votes, counts, pitches, results, reports] = await Promise.all([
        supabase.from('groups').select('id, code, name, host_user_id, lock_at, lock_mode').eq('id', gid).maybeSingle(),
        supabase.from('players').select('user_id, name, created_at').eq('group_id', gid).order('created_at'),
        supabase.from('votes').select('user_id, theory_id, value').eq('group_id', gid),
        supabase.rpc('vote_counts', { g: gid }),
        supabase.from('pitches').select('id, user_id, text, hidden, created_at').eq('group_id', gid).order('created_at'),
        supabase.from('results').select('theory_id, value, revealed, revealed_at').eq('group_id', gid),
        supabase.from('reports').select('id, pitch_id, reporter_id, created_at').eq('group_id', gid),
      ]);
      for (const r of [g, players, votes, counts, pitches, results, reports]) if (r.error) fail(r.error);
      if (!g.data) {
        // The group is gone, or we're no longer in it.
        await clearGroup();
        return;
      }
      const voteMap: VoteMap = {};
      for (const v of votes.data ?? []) (voteMap[v.user_id] ??= {})[v.theory_id] = v.value;
      const resultMap: ResultMap = {};
      for (const r of (results.data ?? []) as Result[]) resultMap[r.theory_id] = r;
      const countMap: Record<string, number> = {};
      for (const c of (counts.data ?? []) as { user_id: string; voted: number }[]) countMap[c.user_id] = c.voted;
      const next: Snapshot = {
        group: g.data as Group,
        players: (players.data ?? []) as Player[],
        votes: voteMap,
        counts: countMap,
        pitches: (pitches.data ?? []) as Pitch[],
        results: resultMap,
        reports: (reports.data ?? []) as Report[],
      };
      // A theory that became revealed since we last looked pops up for everyone.
      const nowRevealed = Object.values(resultMap).filter((r) => r.revealed).map((r) => r.theory_id);
      if (seenRevealed.current) {
        const fresh = nowRevealed.filter((id) => !seenRevealed.current!.has(id));
        if (fresh.length) setRevealQueue((q) => [...q, ...fresh.filter((id) => !q.includes(id))]);
      }
      seenRevealed.current = new Set(nowRevealed);
      setSnap(next);
      setOffline(false);
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next)).catch(() => {});
    } catch {
      setOffline(true);
    }
  }, [clearGroup]);

  // ---- realtime + backup poll + refresh when the app comes back
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soon = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void refresh(), 250);
  }, [refresh]);

  useEffect(() => {
    if (!groupId || !uid) return;
    void refresh();
    let channel: RealtimeChannel | null = supabase.channel(`group:${groupId}`);
    for (const table of ['players', 'votes', 'pitches', 'results']) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `group_id=eq.${groupId}` }, soon);
    }
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table: 'groups', filter: `id=eq.${groupId}` }, soon);
    channel.subscribe();
    const poll = setInterval(() => void refresh(), 20000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => {
      clearInterval(poll);
      sub.remove();
      if (channel) void supabase.removeChannel(channel);
    };
  }, [groupId, uid, refresh, soon]);

  // When the clock passes the lock time, reload so everyone's votes show up.
  const { group } = snap;
  useEffect(() => {
    if (!group || group.lock_mode !== 'auto') return;
    const ms = Date.parse(group.lock_at) - Date.now();
    if (ms <= 0 || ms > 2 ** 31 - 1) return;
    const t = setTimeout(() => void refresh(), ms + 1500);
    return () => clearTimeout(t);
  }, [group, refresh]);

  // ---- derived
  const crew = useMemo(() => crewTheories(snap.pitches, snap.players, hiddenAuthors), [snap.pitches, snap.players, hiddenAuthors]);
  const allTheories = useMemo(() => [...BASE_THEORIES, ...crew], [crew]);
  const isHost = !!uid && snap.group?.host_user_id === uid;
  const me = snap.players.find((p) => p.user_id === uid);
  const myVotes = (uid && snap.votes[uid]) || {};

  // Host-only pitches (hidden ones) still need to show in the Host tab: crew covers visible ones.
  const revealId = revealQueue[0];
  const reveal = useMemo(() => {
    if (!revealId) return null;
    const all = [...BASE_THEORIES, ...crewTheories(snap.pitches, snap.players)];
    return all.find((t) => t.id === revealId) ?? null;
  }, [revealId, snap.pitches, snap.players]);
  const dismissReveal = useCallback(() => setRevealQueue((q) => q.slice(1)), []);

  // ---- actions
  const enter = useCallback(
    async (g: Group, id: string) => {
      await AsyncStorage.setItem(GROUP_KEY, g.id);
      seenRevealed.current = null;
      setUid(id);
      setSnap({ ...EMPTY, group: g });
      setGroupId(g.id);
    },
    [],
  );

  const createGroup = useCallback(
    async (playerName: string, groupName: string) => {
      const id = await ensureSignedIn();
      const { data, error } = await supabase.rpc('create_group', { group_name: groupName.trim(), player_name: playerName.trim() });
      if (error) fail(error);
      await enter(data as Group, id);
    },
    [enter],
  );

  const joinGroup = useCallback(
    async (playerName: string, code: string) => {
      const id = await ensureSignedIn();
      const { data, error } = await supabase.rpc('join_group', { group_code: code, player_name: playerName.trim() });
      if (error) fail(error);
      await enter(data as Group, id);
    },
    [enter],
  );

  const patchVotes = (userId: string, theoryId: string, value: string | null) =>
    setSnap((s) => {
      const mine = { ...(s.votes[userId] ?? {}) };
      if (value == null) delete mine[theoryId];
      else mine[theoryId] = value;
      return { ...s, votes: { ...s.votes, [userId]: mine } };
    });

  const vote = useCallback(
    async (theoryId: string, value: string | null) => {
      if (!uid || !groupId) return;
      const before = snap.votes[uid]?.[theoryId] ?? null;
      patchVotes(uid, theoryId, value); // feels instant; undone if the server says no
      const res =
        value == null
          ? await supabase.from('votes').delete().match({ group_id: groupId, user_id: uid, theory_id: theoryId })
          : await supabase
              .from('votes')
              .upsert({ group_id: groupId, user_id: uid, theory_id: theoryId, value }, { onConflict: 'group_id,user_id,theory_id' });
      if (res.error) {
        patchVotes(uid, theoryId, before);
        fail(res.error);
      }
    },
    [uid, groupId, snap.votes],
  );

  const pitch = useCallback(
    async (text: string) => {
      if (!uid || !groupId) return;
      if (snap.pitches.filter((p) => p.user_id === uid).length >= MAX_PITCHES) {
        throw new Error(`You can pitch up to ${MAX_PITCHES} theories.`);
      }
      const { error } = await supabase.from('pitches').insert({ group_id: groupId, user_id: uid, text: text.trim() });
      if (error) fail(error);
      await refresh();
    },
    [uid, groupId, snap.pitches, refresh],
  );

  const deletePitch = useCallback(
    async (pitchId: string) => {
      const { error } = await supabase.from('pitches').delete().eq('id', pitchId);
      if (error) fail(error);
      await refresh();
    },
    [refresh],
  );

  const report = useCallback(
    async (pitchId: string) => {
      if (!uid || !groupId) return;
      const { error } = await supabase.from('reports').insert({ group_id: groupId, pitch_id: pitchId, reporter_id: uid });
      if (error && error.code !== '23505') fail(error); // already reported is fine
    },
    [uid, groupId],
  );

  const hideAuthor = useCallback(async (userId: string) => {
    setHiddenAuthors((h) => {
      const next = h.includes(userId) ? h : [...h, userId];
      AsyncStorage.setItem(HIDDEN_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const rename = useCallback(
    async (name: string) => {
      if (!uid || !groupId) return;
      const { error } = await supabase.from('players').update({ name: name.trim() }).match({ group_id: groupId, user_id: uid });
      if (error) fail(error);
      await refresh();
    },
    [uid, groupId, refresh],
  );

  const leave = useCallback(async () => {
    if (groupId) {
      const { error } = await supabase.rpc('leave_group', { g: groupId });
      if (error) fail(error);
    }
    await clearGroup();
  }, [groupId, clearGroup]);

  const deleteMyData = useCallback(async () => {
    const { error } = await supabase.rpc('delete_my_data');
    if (error) fail(error);
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    await AsyncStorage.multiRemove([GROUP_KEY, CACHE_KEY, HIDDEN_KEY]);
    setHiddenAuthors([]);
    setUid(null);
    await clearGroup();
  }, [clearGroup]);

  const setLockMode = useCallback(
    async (mode: LockMode) => {
      if (!groupId) return;
      const { error } = await supabase.from('groups').update({ lock_mode: mode }).eq('id', groupId);
      if (error) fail(error);
      await refresh();
    },
    [groupId, refresh],
  );

  const setResult = useCallback(
    async (theoryId: string, value: string | null) => {
      if (!groupId) return;
      const res =
        value == null
          ? await supabase.from('results').delete().match({ group_id: groupId, theory_id: theoryId })
          : await supabase
              .from('results')
              .upsert(
                { group_id: groupId, theory_id: theoryId, value, revealed: snap.results[theoryId]?.revealed ?? false },
                { onConflict: 'group_id,theory_id' },
              );
      if (res.error) fail(res.error);
      await refresh();
    },
    [groupId, snap.results, refresh],
  );

  const setRevealed = useCallback(
    async (theoryId: string, revealed: boolean) => {
      if (!groupId) return;
      const { error } = await supabase.from('results').update({ revealed }).match({ group_id: groupId, theory_id: theoryId });
      if (error) fail(error);
      await refresh();
    },
    [groupId, refresh],
  );

  const removePitch = useCallback(
    async (pitchId: string) => {
      const { error } = await supabase.from('pitches').update({ hidden: true }).eq('id', pitchId);
      if (error) fail(error);
      await refresh();
    },
    [refresh],
  );

  const value: Game = {
    ...snap,
    ready,
    uid,
    groupId,
    isHost,
    me,
    myVotes,
    crew,
    allTheories,
    hiddenAuthors,
    offline,
    reveal,
    dismissReveal,
    refresh,
    createGroup,
    joinGroup,
    vote,
    pitch,
    deletePitch,
    report,
    hideAuthor,
    rename,
    leave,
    deleteMyData,
    setLockMode,
    setResult,
    setRevealed,
    removePitch,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export { pitchTheoryId };
