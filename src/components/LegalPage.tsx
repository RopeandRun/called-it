import { Stack } from 'expo-router';
import Head from 'expo-router/head';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FAN_MADE } from '../content/copy';
import type { Doc } from '../content/legal';
import { color, font } from '../theme';
import { Head as H, Muted, Text } from './ui';

export function LegalPage({ doc }: { doc: Doc }) {
  const insets = useSafeAreaInsets();
  return (
    <>
      <Stack.Screen options={{ title: doc.title }} />
      <Head>
        <title>{`${doc.title} · Called It`}</title>
      </Head>
      <ScrollView contentContainerStyle={[styles.pad, { paddingBottom: insets.bottom + 40 }]}>
        <H style={{ fontSize: 28, marginTop: 8 }}>{doc.title}</H>
        <Muted style={{ marginBottom: 8 }}>Called It · Updated {doc.updated}</Muted>
        {doc.blocks.map((b, i) => (
          <View key={i} style={{ marginTop: 14 }}>
            {b.h ? <Text style={styles.h}>{b.h}</Text> : null}
            {b.p.map((p) => (
              <Text key={p} style={styles.p} selectable>
                {p}
              </Text>
            ))}
          </View>
        ))}
        <Muted style={{ marginTop: 28 }}>{FAN_MADE}</Muted>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 18, maxWidth: 680, width: '100%', alignSelf: 'center' },
  h: { fontFamily: font.bodyBold, color: color.ink, fontSize: 16, marginBottom: 4 },
  p: { marginBottom: 6, fontSize: 15, lineHeight: 22 },
});
