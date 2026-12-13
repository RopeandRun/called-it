// The full-screen card everyone sees when the host reveals a theory.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { calledBy, resultLabel, revealedValue, UNCLEAR, YES } from '../engine/game';
import { useGame } from '../state/game';
import { color, font } from '../theme';
import { Muted, success, Text } from './ui';

export function RevealOverlay() {
  const { reveal, dismissReveal, results, votes, players } = useGame();
  const scale = useRef(new Animated.Value(0.7)).current;
  const fade = useRef(new Animated.Value(0)).current;

  const value = reveal ? revealedValue(results, reveal.id) : undefined;
  useEffect(() => {
    if (!reveal) return;
    success();
    scale.setValue(0.7);
    fade.setValue(0);
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) {
        scale.setValue(1);
        fade.setValue(1);
        return;
      }
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
        Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    });
  }, [reveal, scale, fade]);

  if (!reveal || value == null) return null;
  const right = calledBy(reveal, results, votes, players).map((p) => p.name);
  const c = value === UNCLEAR ? color.muted : reveal.type === 'believe' ? (value === YES ? color.green : color.red) : color.gold;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismissReveal} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={dismissReveal} accessibilityRole="button" accessibilityLabel="Close the reveal">
        <Animated.View style={[styles.card, { borderColor: c, shadowColor: c, opacity: fade, transform: [{ scale }] }]}>
          <Text style={styles.k}>THE THEORY</Text>
          <Text style={styles.q}>{reveal.title}</Text>
          <Text style={[styles.a, { color: c }]} maxFontSizeMultiplier={1.2}>{resultLabel(reveal, value)}</Text>
          <View style={{ marginTop: 18 }}>
            {value === UNCLEAR ? (
              <Muted style={styles.who}>No call either way.</Muted>
            ) : right.length ? (
              <Text style={styles.who}>
                Called it: <Text style={[styles.who, { color: color.green, fontFamily: font.bodyBold }]}>{right.join(', ')}</Text>
              </Text>
            ) : (
              <Muted style={styles.who}>Nobody called it.</Muted>
            )}
          </View>
          <Muted style={{ marginTop: 16, textAlign: 'center' }}>Tap to close</Muted>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5,6,9,0.92)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: color.card,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowOpacity: 0.45,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
  },
  k: { fontFamily: font.headMed, color: color.muted, letterSpacing: 2.5, fontSize: 13 },
  q: { fontFamily: font.bodySemi, color: color.ink, fontSize: 19, lineHeight: 25, textAlign: 'center', marginTop: 10, marginBottom: 16 },
  a: { fontFamily: font.head, textTransform: 'uppercase', fontSize: 42, lineHeight: 46, textAlign: 'center' },
  who: { fontSize: 15, textAlign: 'center' },
});
