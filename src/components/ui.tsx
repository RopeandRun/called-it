import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Alert, Modal, Platform, Pressable, StyleSheet, Text as RNText, View,
  type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorText } from '../state/backend';
import { color, font, heatColor, radius, TAP } from '../theme';

// ---------------------------------------------------------------- text
/** Body text: Inter, scales with Dynamic Type up to a point so cards stay readable. */
export function Text({ style, ...rest }: TextProps) {
  return <RNText maxFontSizeMultiplier={1.6} {...rest} style={[styles.body, style]} />;
}
/** Oswald, uppercase. */
export function Head({ style, ...rest }: TextProps) {
  return <RNText maxFontSizeMultiplier={1.4} accessibilityRole="header" {...rest} style={[styles.head, style]} />;
}
export function Muted({ style, ...rest }: TextProps) {
  return <Text {...rest} style={[styles.muted, style]} />;
}

// ---------------------------------------------------------------- haptics
export const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};
export const thud = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};
export const success = () => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

// ---------------------------------------------------------------- dialogs
/** Yes/no question that works on iPhone and on the web. */
export function confirm(title: string, message: string, ok: string, destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]),
  );
}
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

// ---------------------------------------------------------------- buttons
type BtnKind = 'primary' | 'ghost' | 'danger' | 'gold';
export function Button({
  label, onPress, kind = 'primary', small, disabled, busy, style, accessibilityLabel,
}: {
  label: string;
  onPress: () => void | Promise<void>;
  kind?: BtnKind;
  small?: boolean;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const bg = { primary: color.red, ghost: 'transparent', danger: 'transparent', gold: color.gold }[kind];
  const fg = { primary: '#fff', ghost: color.text, danger: color.red, gold: color.onGold }[kind];
  const border = { primary: color.red, ghost: color.border, danger: color.red, gold: color.gold }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled || !!busy }}
      disabled={disabled || busy}
      onPress={() => {
        tap();
        void onPress();
      }}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <RNText maxFontSizeMultiplier={1.3} style={[styles.btnText, small && { fontSize: 14 }, { color: fg }]}>{label}</RNText>}
    </Pressable>
  );
}

export function LinkText({ children, onPress, style }: { children: ReactNode; onPress: () => void; style?: StyleProp<TextStyle> }) {
  return (
    <Text accessibilityRole="link" onPress={onPress} style={[{ color: color.gold, textDecorationLine: 'underline' }, style]}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------- containers
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <View style={styles.section}>
      <Head style={styles.sectionText}>{title}</Head>
      {note ? <Muted style={{ fontSize: 12 }}>{note}</Muted> : null}
    </View>
  );
}

export function Banner({ children, error }: { children: ReactNode; error?: boolean }) {
  return (
    <View style={[styles.banner, error && { borderLeftColor: color.red, backgroundColor: '#221312' }]}>
      <Text style={{ color: error ? '#f2c6c1' : color.ink, fontSize: 14 }}>{children}</Text>
    </View>
  );
}

export function HeatPill({ heat, label }: { heat: string; label: string }) {
  const c = heatColor[heat] ?? color.muted;
  return (
    <View style={[styles.pill, { borderColor: c }]}>
      <RNText maxFontSizeMultiplier={1.3} style={[styles.pillText, { color: c }]}>{label}</RNText>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[styles.chip, on && { borderColor: color.gold, backgroundColor: '#1f1b10' }]}
    >
      <RNText maxFontSizeMultiplier={1.3} style={[styles.chipText, on && { color: color.ink }]}>{label}</RNText>
    </Pressable>
  );
}

// ---------------------------------------------------------------- action sheet
export type SheetAction = { label: string; onPress: () => void; destructive?: boolean };

/** A bottom sheet of actions (the "..." menu). Same look on iPhone and the web. */
export function ActionSheet({ visible, title, actions, onClose }: { visible: boolean; title?: string; actions: SheetAction[]; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        {title ? <Muted style={{ textAlign: 'center', marginBottom: 8 }} numberOfLines={2}>{title}</Muted> : null}
        {actions.map((a) => (
          <Pressable
            key={a.label}
            accessibilityRole="button"
            onPress={() => {
              tap();
              onClose();
              a.onPress();
            }}
            style={({ pressed }) => [styles.sheetRow, pressed && { backgroundColor: color.card2 }]}
          >
            <Text style={{ fontFamily: font.bodySemi, fontSize: 16, color: a.destructive ? color.red : color.ink }}>{a.label}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.sheetRow, { borderBottomWidth: 0 }]}>
          <Text style={{ fontFamily: font.bodySemi, fontSize: 16, color: color.muted }}>Cancel</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

/** Runs an async action with a busy flag and shows any error. */
export function useBusy(): [boolean, (fn: () => Promise<unknown>, errorTitle?: string) => Promise<void>] {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, errorTitle = "Couldn't do that") => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      notify(errorTitle, errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return [busy, run];
}

const styles = StyleSheet.create({
  body: { fontFamily: font.body, color: color.text, fontSize: 15, lineHeight: 21 },
  head: { fontFamily: font.head, color: color.ink, textTransform: 'uppercase', letterSpacing: 0.5 },
  muted: { color: color.muted, fontSize: 13, lineHeight: 18 },
  btn: {
    minHeight: TAP,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSmall: { minHeight: TAP, paddingHorizontal: 12 },
  btnText: { fontFamily: font.headMed, textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 16 },
  card: { backgroundColor: color.card, borderColor: color.border, borderWidth: 1, borderRadius: radius, padding: 14, marginBottom: 10 },
  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 20, marginBottom: 8, marginHorizontal: 2 },
  sectionText: { fontSize: 18, color: color.gold },
  banner: { borderLeftWidth: 3, borderLeftColor: color.gold, backgroundColor: '#1b1910', padding: 12, borderRadius: 8, marginBottom: 12 },
  pill: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 8 },
  pillText: { fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 0.5, textTransform: 'uppercase' },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.card,
    borderRadius: 99,
    paddingHorizontal: 14,
    marginRight: 6,
  },
  chipText: { fontFamily: font.bodyMed, color: color.muted, fontSize: 13 },
  backdrop: { flex: 1, backgroundColor: 'rgba(5,6,9,0.6)' },
  sheet: { backgroundColor: color.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingTop: 14, paddingHorizontal: 12, borderTopWidth: 1, borderColor: color.border },
  sheetRow: { minHeight: 52, justifyContent: 'center', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
});
