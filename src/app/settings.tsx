import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, confirm, Muted, notify, Text, useBusy } from '../components/ui';
import { FAN_MADE, SUPPORT_EMAIL } from '../content/copy';
import { MAX_NAME_LEN } from '../engine/game';
import { hasBlockedWords } from '../engine/words';
import { useGame, useLocked } from '../state/game';
import { color, font, TAP } from '../theme';

export default function Settings() {
  const insets = useSafeAreaInsets();
  const game = useGame();
  const locked = useLocked();
  const [name, setName] = useState(game.me?.name ?? '');
  const [saving, runSave] = useBusy();
  const [leaving, runLeave] = useBusy();
  const [deleting, runDelete] = useBusy();
  useEffect(() => setName(game.me?.name ?? ''), [game.me?.name]);

  const changed = name.trim() && name.trim() !== game.me?.name;

  const done = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/welcome');
  };

  return (
    <ScrollView contentContainerStyle={[styles.pad, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
      {game.groupId ? (
        <>
          <Card>
            <Text style={styles.h}>Your name</Text>
            <TextInput
              value={name}
              onChangeText={(t) => setName(t.slice(0, MAX_NAME_LEN))}
              maxLength={MAX_NAME_LEN}
              editable={!locked}
              style={[styles.input, locked && { opacity: 0.6 }]}
              accessibilityLabel="Your name"
            />
            {locked ? (
              <Muted style={{ marginTop: 8 }}>Names are locked with the votes.</Muted>
            ) : (
              <Button
                label="Save name"
                small
                disabled={!changed}
                busy={saving}
                style={{ marginTop: 10, alignSelf: 'flex-start' }}
                onPress={() =>
                  runSave(async () => {
                    if (hasBlockedWords(name)) throw new Error("Let's keep it friendly. Try a different name.");
                    await game.rename(name);
                  }, "Couldn't change your name")
                }
              />
            )}
          </Card>

          <Card>
            <Text style={styles.h}>{game.group?.name ?? 'Your group'}</Text>
            <Muted style={{ marginTop: 2 }}>
              Code <Text style={{ fontFamily: font.head, color: color.gold, letterSpacing: 2 }}>{game.group?.code}</Text>
              {game.isHost ? ' · you host this group' : ''}
            </Muted>
            <Button
              label="Leave group"
              kind="ghost"
              busy={leaving}
              style={{ marginTop: 12 }}
              onPress={async () => {
                const msg = game.isHost
                  ? 'Your votes and pitches in this group are deleted. Hosting passes to the next person who joined.'
                  : 'Your votes and pitches in this group are deleted.';
                if (!(await confirm('Leave this group?', msg, 'Leave', true))) return;
                await runLeave(async () => {
                  await game.leave();
                  done();
                }, "Couldn't leave");
              }}
            />
          </Card>
        </>
      ) : null}

      <Card>
        <Text style={styles.h}>Delete my data</Text>
        <Muted style={{ marginTop: 2, marginBottom: 10 }}>
          Removes your name, votes, pitches, reports and your anonymous sign-in from our server, right away. This can't be undone.
        </Muted>
        <Button
          label="Delete my data"
          kind="danger"
          busy={deleting}
          onPress={async () => {
            if (!(await confirm('Delete all your data?', "Everything about you is removed from Called It. This can't be undone.", 'Delete', true))) return;
            await runDelete(async () => {
              await game.deleteMyData();
              notify('Your data is deleted');
              done();
            }, "Couldn't delete your data");
          }}
        />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <Row label="Privacy Policy" onPress={() => router.push('/privacy')} />
        <Row label="Terms" onPress={() => router.push('/terms')} />
        <Row label="Support" onPress={() => router.push('/support')} />
        <Row label={`Email ${SUPPORT_EMAIL}`} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Called%20It`)} last />
      </Card>

      <Muted style={{ textAlign: 'center', marginTop: 8 }}>{FAN_MADE}</Muted>
      <Muted style={{ textAlign: 'center', marginTop: 4, fontSize: 12 }}>Called It {Constants.expoConfig?.version ?? ''}</Muted>
    </ScrollView>
  );
}

function Row({ label, onPress, last }: { label: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => [styles.row, last && { borderBottomWidth: 0 }, pressed && { opacity: 0.6 }]}
    >
      <Text style={{ color: color.ink, flex: 1 }}>{label}</Text>
      <Text style={{ color: color.muted, fontSize: 18 }}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 14, paddingTop: 14, maxWidth: 680, width: '100%', alignSelf: 'center' },
  h: { fontFamily: font.bodyBold, color: color.ink, fontSize: 16 },
  input: {
    minHeight: 48,
    marginTop: 8,
    backgroundColor: color.card2,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    color: color.ink,
    fontFamily: font.body,
    fontSize: 17,
  },
  row: { minHeight: TAP + 4, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
});
