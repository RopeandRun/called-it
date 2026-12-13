import { Image } from 'expo-image';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Head, LinkText, Muted, notify, tap, Text } from '../components/ui';
import { FAN_MADE } from '../content/copy';
import { cleanCode, MAX_NAME_LEN } from '../engine/game';
import { hasBlockedWords } from '../engine/words';
import { errorText } from '../state/backend';
import { PACK, useGame } from '../state/game';
import { color, font, TAP } from '../theme';

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const game = useGame();
  const params = useLocalSearchParams<{ code?: string }>();
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [name, setName] = useState('');
  const [code, setCode] = useState(() => cleanCode(params.code ?? ''));
  const [groupName, setGroupName] = useState('Doomsday Night');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (game.ready && game.groupId) return <Redirect href="/theories" />;

  const nameOk = name.trim().length > 0;
  const ready = nameOk && agreed && (mode === 'join' ? code.length === 6 : groupName.trim().length > 0);

  const submit = async () => {
    if (hasBlockedWords(name) || (mode === 'create' && hasBlockedWords(groupName))) {
      notify("Let's keep it friendly", 'Try a different name.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'join') await game.joinGroup(name, code);
      else await game.createGroup(name, groupName);
      router.replace('/theories');
    } catch (e) {
      notify(mode === 'join' ? "Couldn't join" : "Couldn't create the group", errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: 'center' }}>
          <Image source={require('../../assets/images/logo-256.png')} style={styles.logo} accessibilityLabel="Called It logo" />
          <Head style={styles.h1} accessibilityRole="header">
            Called <Head style={[styles.h1, { color: color.red }]}>It</Head>
          </Head>
          <Muted style={{ textAlign: 'center', marginTop: 8, fontSize: 14 }}>
            {PACK.pack} fan theories. Vote, pitch your own, and see who called it after the movie.
          </Muted>
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {(['join', 'create'] as const).map((m) => (
            <Pressable
              key={m}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === m }}
              onPress={() => {
                tap();
                setMode(m);
              }}
              style={[styles.tab, mode === m && styles.tabOn]}
            >
              <Text style={[styles.tabText, mode === m && { color: color.ink }]}>{m === 'join' ? 'Join a group' : 'Create a group'}</Text>
            </Pressable>
          ))}
        </View>

        <Card>
          <Text style={styles.label}>Your name</Text>
          <TextInput
            value={name}
            onChangeText={(t) => setName(t.slice(0, MAX_NAME_LEN))}
            maxLength={MAX_NAME_LEN}
            placeholder="The name everyone sees"
            placeholderTextColor={color.muted}
            autoCapitalize="words"
            autoCorrect={false}
            textContentType="nickname"
            style={styles.input}
            accessibilityLabel="Your name"
          />
          {mode === 'join' ? (
            <>
              <Text style={[styles.label, { marginTop: 14 }]}>Group code</Text>
              <TextInput
                value={code}
                onChangeText={(t) => setCode(cleanCode(t))}
                placeholder="ABC234"
                placeholderTextColor={color.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={8}
                style={[styles.input, styles.code]}
                accessibilityLabel="Group code"
              />
            </>
          ) : (
            <>
              <Text style={[styles.label, { marginTop: 14 }]}>Group name</Text>
              <TextInput
                value={groupName}
                onChangeText={(t) => setGroupName(t.slice(0, 40))}
                maxLength={40}
                placeholderTextColor={color.muted}
                style={styles.input}
                accessibilityLabel="Group name"
              />
              <Muted style={{ marginTop: 8 }}>You'll be the host: you lock votes and reveal the answers after the movie.</Muted>
            </>
          )}

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            accessibilityLabel="I agree not to post anything offensive, and to the Terms and Privacy Policy"
            onPress={() => {
              tap();
              setAgreed((a) => !a);
            }}
            style={styles.check}
          >
            <View style={[styles.box, agreed && { backgroundColor: color.red, borderColor: color.red }]}>
              {agreed ? <Text style={{ color: '#fff', fontFamily: font.bodyBold, fontSize: 14, lineHeight: 16 }}>✓</Text> : null}
            </View>
            <Text style={{ flex: 1, fontSize: 14 }}>
              I agree not to post anything offensive, and to the <LinkText onPress={() => router.push('/terms')}>Terms</LinkText> and{' '}
              <LinkText onPress={() => router.push('/privacy')}>Privacy Policy</LinkText>.
            </Text>
          </Pressable>

          <Button
            label={mode === 'join' ? 'Join' : 'Create the group'}
            onPress={submit}
            disabled={!ready}
            busy={busy}
            style={{ marginTop: 14 }}
          />
        </Card>

        <Muted style={{ textAlign: 'center', marginTop: 8 }}>
          Votes stay hidden until {PACK.lockLabel}. No points, no bets: just bragging rights.
        </Muted>
        <Muted style={{ textAlign: 'center', marginTop: 24, fontSize: 12 }}>{FAN_MADE}</Muted>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  logo: { width: 84, height: 84, borderRadius: 20, marginBottom: 12 },
  h1: { fontSize: 40, lineHeight: 46 },
  tabs: { flexDirection: 'row', gap: 6, marginTop: 24, marginBottom: 12 },
  tab: { flex: 1, minHeight: TAP, borderRadius: 10, borderWidth: 1, borderColor: color.border, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center' },
  tabOn: { borderColor: color.red, backgroundColor: '#2a1513' },
  tabText: { fontFamily: font.headMed, textTransform: 'uppercase', letterSpacing: 0.5, color: color.muted, fontSize: 15 },
  label: { fontFamily: font.bodySemi, color: color.ink, fontSize: 14, marginBottom: 6 },
  input: {
    minHeight: 48,
    backgroundColor: color.card2,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    color: color.ink,
    fontFamily: font.body,
    fontSize: 17,
  },
  code: { fontFamily: font.headMed, letterSpacing: 6, fontSize: 22, textAlign: 'center' },
  check: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 16, minHeight: TAP },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: color.muted, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
