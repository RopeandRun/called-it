import { Redirect } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '../../components/TopBar';
import { Banner, Button, Card, confirm, Muted, notify, SectionTitle, tap, Text } from '../../components/ui';
import { crewTheories, NO, nextReady, UNCLEAR, YES, type LockMode, type Result, type Theory } from '../../engine/game';
import { errorText } from '../../state/backend';
import { BASE_THEORIES, PACK, useGame } from '../../state/game';
import { color, font, TAP } from '../../theme';

const LOCKS: { mode: LockMode; label: string }[] = [
  { mode: 'auto', label: 'Auto' },
  { mode: 'open', label: 'Force open' },
  { mode: 'locked', label: 'Force locked' },
];

export default function Host() {
  const insets = useSafeAreaInsets();
  const game = useGame();
  const [busyLock, setBusyLock] = useState<LockMode | null>(null);
  const [busyNext, setBusyNext] = useState(false);
  const crew = useMemo(() => crewTheories(game.pitches, game.players), [game.pitches, game.players]);
  const ordered = useMemo(() => [...BASE_THEORIES, ...crew], [crew]);
  if (!game.isHost) return <Redirect href="/theories" />;

  const mode = game.group?.lock_mode ?? 'auto';
  const next = nextReady(ordered, game.results);
  const revealedCount = ordered.filter((t) => game.results[t.id]?.revealed).length;
  const names = new Map(game.players.map((p) => [p.user_id, p.name]));

  // Reported pitches that are still showing.
  const reported = game.pitches
    .filter((p) => !p.hidden)
    .map((p) => ({ pitch: p, n: game.reports.filter((r) => r.pitch_id === p.id).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);

  const remove = async (pitchId: string) => {
    if (!(await confirm('Remove this crew theory?', 'Nobody will see it anymore.', 'Remove', true))) return;
    game.removePitch(pitchId).catch((e) => notify("Couldn't remove", errorText(e)));
  };

  const groups: [string, Theory[]][] = [
    ...PACK.categories.map((c) => [c.title, BASE_THEORIES.filter((t) => t.cat === c.id)] as [string, Theory[]]),
    ['Crew theories', crew],
  ];

  return (
    <ScrollView contentContainerStyle={[styles.pad, { paddingTop: insets.top + 8, paddingBottom: 40 }]}>
      <TopBar sub={game.group ? `Host tools · code ${game.group.code}` : 'Host tools'} />

      {reported.length ? (
        <>
          <SectionTitle title="Reported" note={`${reported.length} to look at`} />
          {reported.map(({ pitch, n }) => (
            <Card key={pitch.id} style={{ borderColor: color.red }}>
              <Text style={{ color: color.ink, fontFamily: font.bodySemi }}>{pitch.text}</Text>
              <Muted style={{ marginTop: 4 }}>
                by {names.get(pitch.user_id) ?? 'someone who left'} · reported {n} {n === 1 ? 'time' : 'times'}
              </Muted>
              <Button label="Remove" kind="danger" small onPress={() => remove(pitch.id)} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
            </Card>
          ))}
        </>
      ) : null}

      <Card>
        <Text style={styles.cardTitle}>Voting lock</Text>
        <Muted style={{ marginTop: 2, marginBottom: 10 }}>Auto locks at {PACK.lockLabel}. Override if showtime moves.</Muted>
        <View style={styles.row}>
          {LOCKS.map((l) => (
            <Button
              key={l.mode}
              label={l.label}
              small
              kind={mode === l.mode ? 'primary' : 'ghost'}
              busy={busyLock === l.mode}
              style={{ flex: 1, paddingHorizontal: 6 }}
              accessibilityLabel={`${l.label}${mode === l.mode ? ', selected' : ''}`}
              onPress={async () => {
                setBusyLock(l.mode);
                try {
                  await game.setLockMode(l.mode);
                } catch (e) {
                  notify("Couldn't change the lock", errorText(e));
                } finally {
                  setBusyLock(null);
                }
              }}
            />
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Reveal night</Text>
        <Muted style={{ marginTop: 2, marginBottom: 10 }}>
          Set each result, then Reveal. Everyone with the app open gets a pop-up. Results stay hidden until you reveal them. {revealedCount} of{' '}
          {ordered.length} revealed.
        </Muted>
        <Button
          label={next ? 'Reveal next ready theory' : 'Nothing ready to reveal'}
          kind="gold"
          disabled={!next}
          busy={busyNext}
          onPress={async () => {
            if (!next) return;
            setBusyNext(true);
            try {
              await game.setRevealed(next.id, true);
            } catch (e) {
              notify("Couldn't reveal", errorText(e));
            } finally {
              setBusyNext(false);
            }
          }}
        />
        {next ? <Muted style={{ marginTop: 8 }} numberOfLines={2}>Next: {next.title}</Muted> : null}
      </Card>

      {mode !== 'locked' && Date.now() < Date.parse(game.group?.lock_at ?? '') ? (
        <Banner>Voting is still open. You can set results now; nobody sees them until you reveal.</Banner>
      ) : null}

      {groups.map(([title, list]) => (
        <View key={title}>
          <SectionTitle title={title} />
          {list.length ? null : <Muted>None yet.</Muted>}
          {list.map((t) => (
            <HostRow key={t.id} theory={t} result={game.results[t.id]} onRemove={t.pitchId ? () => remove(t.pitchId!) : undefined} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const HostRow = memo(function HostRow({ theory: t, result, onRemove }: { theory: Theory; result: Result | undefined; onRemove?: () => void }) {
  const game = useGame();
  const [busy, setBusy] = useState(false);
  const opts: [string, string][] =
    t.type === 'believe' ? [[YES, 'Confirmed'], [NO, 'Busted']] : (t.options ?? []).map((o) => [o, o] as [string, string]);
  opts.push([UNCLEAR, 'Still a mystery']);
  const revealed = !!result?.revealed;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      notify("Couldn't save", errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={revealed ? { borderColor: '#3a4256' } : undefined}>
      <Text style={{ fontFamily: font.bodySemi, color: color.ink, fontSize: 15 }}>
        {t.title}
        {revealed ? <Text style={{ color: color.green, fontSize: 13 }}>  · revealed</Text> : null}
      </Text>
      {t.author ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Muted>by {t.author}</Muted>
          {onRemove ? (
            <Pressable accessibilityRole="button" onPress={onRemove} style={{ minHeight: TAP, justifyContent: 'center' }}>
              <Text style={{ color: color.red, fontSize: 13, fontFamily: font.bodySemi }}>Remove</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <View style={styles.opts}>
        {opts.map(([value, label]) => {
          const on = result?.value === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: busy }}
              disabled={busy}
              onPress={() => {
                tap();
                void run(() => game.setResult(t.id, on && !revealed ? null : value));
              }}
              style={[styles.opt, on && { backgroundColor: color.ink, borderColor: color.ink }]}
            >
              <Text style={[{ fontSize: 13 }, on && { color: color.bg, fontFamily: font.bodyBold }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={[styles.row, { marginTop: 10 }]}>
        <Button
          label={revealed ? 'Hide' : 'Reveal'}
          small
          kind={revealed ? 'ghost' : 'gold'}
          disabled={!result}
          busy={busy}
          onPress={() => run(() => game.setRevealed(t.id, !revealed))}
          style={{ minWidth: 110 }}
        />
        {!result ? <Muted style={{ flex: 1 }}>Pick a result first</Muted> : null}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 14, maxWidth: 680, width: '100%', alignSelf: 'center' },
  cardTitle: { fontFamily: font.bodyBold, color: color.ink, fontSize: 16 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  opts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  opt: { minHeight: TAP, borderWidth: 1, borderColor: color.border, backgroundColor: color.card2, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, justifyContent: 'center' },
});
