import { useCallback, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TheoryCard } from '../../components/TheoryCard';
import { TopBar } from '../../components/TopBar';
import {
  ActionSheet, Banner, Button, Card, Chip, confirm, Muted, notify, SectionTitle, Text, thud, useBusy,
} from '../../components/ui';
import { MAX_PITCH_LEN, MAX_PITCHES, type Theory } from '../../engine/game';
import { hasBlockedWords } from '../../engine/words';
import { errorText } from '../../state/backend';
import { BASE_THEORIES, PACK, useGame, useLocked } from '../../state/game';
import { color, font } from '../../theme';

const CREW = 'crew';

export default function Theories() {
  const insets = useSafeAreaInsets();
  const game = useGame();
  const locked = useLocked();
  const [filter, setFilter] = useState('all');
  const [menuFor, setMenuFor] = useState<Theory | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const all = game.allTheories;
  const voted = all.filter((t) => game.myVotes[t.id] != null).length;

  const onVote = useCallback(
    (id: string, value: string | null) => {
      thud();
      game.vote(id, value).catch((e) => notify("Your vote didn't save", errorText(e)));
    },
    [game.vote],
  );
  const onDelete = useCallback(
    async (pitchId: string) => {
      if (!(await confirm('Delete this theory?', 'Votes on it go too.', 'Delete', true))) return;
      game.deletePitch(pitchId).catch((e) => notify("Couldn't delete", errorText(e)));
    },
    [game.deletePitch],
  );

  const sections = useMemo(() => {
    const cats = PACK.categories.filter((c) => filter === 'all' || filter === c.id);
    return cats.map((c) => ({ ...c, list: BASE_THEORIES.filter((t) => t.cat === c.id) }));
  }, [filter]);

  const card = (t: Theory) => (
    <TheoryCard
      key={t.id}
      theory={t}
      locked={locked}
      mine={game.myVotes[t.id]}
      votes={game.votes}
      results={game.results}
      uid={game.uid}
      onVote={onVote}
      onDelete={onDelete}
      onMenu={setMenuFor}
    />
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        stickyHeaderIndices={[1]}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            tintColor={color.muted}
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await game.refresh();
              setRefreshing(false);
            }}
          />
        }
      >
        <View style={[styles.pad, { paddingTop: insets.top + 8 }]}>
          <TopBar />
          <View style={styles.progressRow}>
            <Muted>{game.me ? `${game.me.name} · ` : ''}{voted} of {all.length} voted</Muted>
          </View>
          <View style={styles.progress}>
            <View style={{ flex: voted, backgroundColor: color.gold }} />
            <View style={{ flex: Math.max(all.length - voted, 0) }} />
          </View>
        </View>

        <View style={styles.chipsWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label="All" on={filter === 'all'} onPress={() => setFilter('all')} />
            {PACK.categories.map((c) => (
              <Chip key={c.id} label={c.title} on={filter === c.id} onPress={() => setFilter(c.id)} />
            ))}
            <Chip label="Crew theories" on={filter === CREW} onPress={() => setFilter(CREW)} />
          </ScrollView>
        </View>

        <View style={styles.pad}>
          {locked ? (
            <Banner>Votes are locked. Each theory gets marked after the movie. Watch for the reveals.</Banner>
          ) : (
            <Muted style={{ marginTop: 4 }}>
              Tap <Text style={{ color: color.green, fontFamily: font.bodySemi, fontSize: 13 }}>Buying it</Text> or{' '}
              <Text style={{ color: color.red, fontFamily: font.bodySemi, fontSize: 13 }}>Not buying it</Text>. Nobody sees anyone's votes
              until {PACK.lockLabel}.
            </Muted>
          )}

          {sections.map((s) => (
            <View key={s.id}>
              <SectionTitle title={s.title} note={`${s.list.length} theories`} />
              {s.list.map(card)}
            </View>
          ))}

          {filter === 'all' || filter === CREW ? (
            <View>
              <SectionTitle title="Crew theories" note="Pitched by the group" />
              {!locked ? <PitchBox /> : null}
              {game.crew.length ? game.crew.map(card) : <Card><Muted style={{ textAlign: 'center' }}>No crew theories yet.</Muted></Card>}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <ActionSheet
        visible={!!menuFor}
        title={menuFor ? `"${menuFor.title}" by ${menuFor.author}` : undefined}
        onClose={() => setMenuFor(null)}
        actions={
          menuFor
            ? [
                {
                  label: 'Report',
                  onPress: async () => {
                    const t = menuFor;
                    if (!(await confirm('Report this theory?', 'The host will see your report and can remove it.', 'Report'))) return;
                    try {
                      await game.report(t.pitchId!);
                      notify('Thanks for reporting', 'The host can take it down.');
                    } catch (e) {
                      notify("Couldn't report", errorText(e));
                    }
                  },
                },
                {
                  label: `Hide posts from ${menuFor.author}`,
                  destructive: true,
                  onPress: async () => {
                    const t = menuFor;
                    if (!(await confirm(`Hide ${t.author}'s posts?`, 'You won\'t see their crew theories on this phone.', 'Hide', true))) return;
                    await game.hideAuthor(t.authorId!);
                  },
                },
              ]
            : []
        }
      />
    </KeyboardAvoidingView>
  );
}

function PitchBox() {
  const game = useGame();
  const [text, setText] = useState('');
  const [busy, run] = useBusy();
  const mine = game.pitches.filter((p) => p.user_id === game.uid).length;
  const left = MAX_PITCHES - mine;
  const ok = text.trim().length >= 3 && left > 0;

  const send = () =>
    run(async () => {
      if (hasBlockedWords(text)) {
        notify("Let's keep it friendly", 'Try different words.');
        return;
      }
      await game.pitch(text);
      setText('');
    }, "Couldn't pitch that");

  return (
    <Card>
      <Text style={{ fontFamily: font.bodyBold, color: color.ink, fontSize: 16 }}>Pitch your own theory</Text>
      <Muted style={{ marginTop: 2, marginBottom: 10 }}>
        {left > 0 ? `You can pitch ${left} more. Everyone votes on it.` : "You've pitched the max. Delete one to add another."}
      </Muted>
      <TextInput
        value={text}
        onChangeText={(t) => setText(t.slice(0, MAX_PITCH_LEN))}
        maxLength={MAX_PITCH_LEN}
        multiline
        editable={left > 0}
        placeholder="e.g. The final shot is Doom sitting on a throne of shields"
        placeholderTextColor={color.muted}
        style={styles.input}
        accessibilityLabel="Your theory"
      />
      <View style={styles.pitchRow}>
        <Muted style={{ fontSize: 12 }}>
          {text.length}/{MAX_PITCH_LEN}
        </Muted>
        <Button label="Pitch it" small onPress={send} disabled={!ok} busy={busy} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 14, maxWidth: 680, width: '100%', alignSelf: 'center' },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progress: { flexDirection: 'row', height: 6, borderRadius: 99, overflow: 'hidden', backgroundColor: color.card2, marginTop: 6, marginBottom: 6 },
  chipsWrap: { backgroundColor: color.bg, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
  chips: { paddingHorizontal: 14 },
  input: {
    minHeight: 80,
    backgroundColor: color.card2,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    color: color.ink,
    fontFamily: font.body,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  pitchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
});
