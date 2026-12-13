import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '../../components/TopBar';
import { Card, Head, Muted, SectionTitle, Text } from '../../components/ui';
import { resultLabel, revealedValue, settled, tally, titles, UNCLEAR, voteLabel } from '../../engine/game';
import { PACK, useGame, useLocked } from '../../state/game';
import { color, font } from '../../theme';

export default function Crew() {
  const insets = useSafeAreaInsets();
  const game = useGame();
  const locked = useLocked();
  const { players, votes, results, allTheories: all, counts, group } = game;

  const board = useMemo(() => tally(players, votes, all, results), [players, votes, all, results]);
  const awards = useMemo(() => titles(players, votes, all, results), [players, votes, all, results]);
  const nSettled = settled(all, results).length;

  return (
    <ScrollView contentContainerStyle={[styles.pad, { paddingTop: insets.top + 8, paddingBottom: 40 }]}>
      <TopBar sub={group ? `${group.name} · code ${group.code}` : undefined} />

      {!locked ? (
        <>
          <SectionTitle title="Who's in" note={`${players.length} joined`} />
          <Card>
            {players.map((p, i) => (
              <View key={p.user_id} style={[styles.row, i === players.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={styles.name}>
                  {p.name}
                  {p.user_id === group?.host_user_id ? <Text style={styles.host}>  HOST</Text> : null}
                  {p.user_id === game.uid ? <Text style={styles.you}>  (you)</Text> : null}
                </Text>
                <Muted>
                  {counts[p.user_id] ?? 0} / {all.length} voted
                </Muted>
              </View>
            ))}
          </Card>
          <Card>
            <Muted style={{ textAlign: 'center' }}>Everyone's votes stay hidden until {PACK.lockLabel}.</Muted>
          </Card>
          {group ? (
            <Card>
              <Text style={{ textAlign: 'center' }}>
                Invite friends with the code{' '}
                <Text style={{ fontFamily: font.head, color: color.gold, fontSize: 18, letterSpacing: 3 }}>{group.code}</Text>
              </Text>
            </Card>
          ) : null}
        </>
      ) : (
        <>
          <SectionTitle title="Who called it" note={`${nSettled} ${nSettled === 1 ? 'theory' : 'theories'} settled`} />
          <Card>
            {!nSettled ? <Muted style={{ marginBottom: 6 }}>Nothing revealed yet. Scores fill in as the host reveals each theory.</Muted> : null}
            {board.map((p, i) => (
              <View key={p.user_id} style={[styles.row, i === board.length - 1 && { borderBottomWidth: 0 }]}>
                <Head style={[styles.rank, i === 0 && p.right > 0 && { color: color.gold }]}>{i + 1}</Head>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{p.name}</Text>
                  <Muted>
                    {p.right} of {p.voted} called
                  </Muted>
                </View>
                <Head style={styles.score} accessibilityLabel={`${p.right} called`}>
                  {p.right}
                </Head>
              </View>
            ))}
          </Card>

          {awards.length ? (
            <>
              <SectionTitle title="Titles" />
              <View style={styles.awards}>
                {awards.map((a) => (
                  <View key={a.title} style={styles.award}>
                    <Head style={styles.awardT}>{a.title}</Head>
                    <Text style={styles.awardW}>{a.name}</Text>
                    <Muted style={{ fontSize: 12 }}>{a.detail}</Muted>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <SectionTitle title="Every vote" />
          {all.map((t) => {
            const r = revealedValue(results, t.id);
            const chips = players.filter((p) => votes[p.user_id]?.[t.id] != null);
            return (
              <Card key={t.id}>
                <Text style={{ fontFamily: font.bodyBold, color: color.ink }}>{t.title}</Text>
                {r != null ? (
                  <Text style={{ color: color.gold, fontFamily: font.bodySemi, marginTop: 4, fontSize: 14 }}>{resultLabel(t, r)}</Text>
                ) : (
                  <Muted style={{ marginTop: 4 }}>Not revealed yet</Muted>
                )}
                <View style={styles.chips}>
                  {chips.length ? (
                    chips.map((p) => {
                      const v = votes[p.user_id][t.id];
                      const scored = r != null && r !== UNCLEAR;
                      const right = scored && v === r;
                      const wrong = scored && v !== r;
                      return (
                        <View key={p.user_id} style={[styles.chip, right && { borderColor: color.green }, wrong && { opacity: 0.5 }]}>
                          <Text
                            style={[styles.chipText, right && { color: color.green }, wrong && { textDecorationLine: 'line-through' }]}
                            accessibilityLabel={`${p.name}: ${voteLabel(t, v)}${right ? ', called it' : wrong ? ', missed' : ''}`}
                          >
                            {p.name}: {voteLabel(t, v)}
                          </Text>
                        </View>
                      );
                    })
                  ) : (
                    <Muted>No votes</Muted>
                  )}
                </View>
              </Card>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 14, maxWidth: 680, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
  name: { flex: 1, fontFamily: font.bodySemi, color: color.ink },
  host: { color: color.gold, fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 0.5 },
  you: { color: color.muted, fontSize: 13 },
  rank: { width: 28, textAlign: 'center', fontSize: 22, color: color.muted },
  score: { fontSize: 24, color: color.green },
  awards: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  award: { flexBasis: '48%', flexGrow: 1, backgroundColor: color.card, borderColor: color.border, borderWidth: 1, borderRadius: 12, padding: 12 },
  awardT: { fontSize: 14, color: color.gold },
  awardW: { fontFamily: font.bodyBold, color: color.ink, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { borderWidth: 1, borderColor: color.border, backgroundColor: color.card2, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 12, lineHeight: 16 },
});
