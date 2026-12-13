import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { lockLine } from '../engine/game';
import { useGame, useNow } from '../state/game';
import { color, TAP } from '../theme';
import { Head, Muted, tap, Text } from './ui';

/** Logo, title, the lock countdown and the gear. On every tab. */
export function TopBar({ title, sub }: { title?: string; sub?: string }) {
  const { group, offline } = useGame();
  const now = useNow(1000);
  const line = lockLine(group, now);
  const locked = line === 'Votes locked';
  return (
    <View style={styles.bar}>
      <Image source={require('../../assets/images/logo-256.png')} style={styles.logo} accessibilityIgnoresInvertColors />
      <View style={{ flex: 1 }}>
        <Head style={styles.title} numberOfLines={1}>
          {title ?? (
            <>
              Called <Head style={[styles.title, { color: color.red }]}>It</Head>
            </>
          )}
        </Head>
        <View style={styles.status} accessible accessibilityLiveRegion="polite">
          <View style={[styles.dot, { backgroundColor: locked ? color.red : color.green }]} />
          <Text style={styles.statusText} numberOfLines={1}>{line}</Text>
        </View>
        {sub ? <Muted numberOfLines={1}>{sub}</Muted> : null}
        {offline ? <Muted style={{ color: color.gold }}>Offline: showing what was saved.</Muted> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Settings"
        onPress={() => {
          tap();
          router.push('/settings');
        }}
        style={styles.gear}
        hitSlop={6}
      >
        <Ionicons name="settings-outline" size={24} color={color.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 10 },
  logo: { width: 44, height: 44, borderRadius: 11 },
  title: { fontSize: 24, lineHeight: 28 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 13, color: color.text },
  gear: { width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center' },
});
