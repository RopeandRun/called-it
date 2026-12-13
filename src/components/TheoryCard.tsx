import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  NO, resultLabel, revealedValue, splitFor, stampFor, UNCLEAR, YES, type ResultMap, type Theory, type VoteMap,
} from '../engine/game';
import { PACK } from '../state/game';
import { color, font, TAP } from '../theme';
import { HeatPill, Muted, tap, Text } from './ui';

type Props = {
  theory: Theory;
  locked: boolean;
  mine: string | undefined;
  votes: VoteMap;
  results: ResultMap;
  uid: string | null;
  onVote: (theoryId: string, value: string | null) => void;
  onDelete?: (pitchId: string) => void;
  onMenu?: (theory: Theory) => void;
};

export const TheoryCard = memo(function TheoryCard({ theory: t, locked, mine, votes, results, uid, onVote, onDelete, onMenu }: Props) {
  const [open, setOpen] = useState(false);
  const r = revealedValue(results, t.id);
  const own = !!t.authorId && t.authorId === uid;
  const choices: { value: string; label: string; kind?: 'yes' | 'no' }[] =
    t.type === 'believe'
      ? [
          { value: YES, label: 'Buying it', kind: 'yes' },
          { value: NO, label: 'Not buying it', kind: 'no' },
        ]
      : (t.options ?? []).map((o) => ({ value: o, label: o }));

  return (
    <View style={styles.card}>
      {r != null ? <Stamp theory={t} value={r} /> : null}
      <HeatPill heat={t.heat} label={t.heat === 'crew' ? 'Crew theory' : (PACK.heatLevels[t.heat] ?? t.heat)} />
      <Text style={[styles.title, r != null && { paddingRight: 104 }]}>{t.title}</Text>
      {t.author ? (
        <View style={styles.byRow}>
          <Muted style={{ fontSize: 12, flexShrink: 1 }}>Pitched by {own ? 'you' : t.author}</Muted>
          {own && !locked && onDelete && t.pitchId ? (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => onDelete(t.pitchId!)}>
              <Text style={styles.link}>Delete</Text>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }} />
          {!own && onMenu ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`More options for the theory by ${t.author}`}
              onPress={() => {
                tap();
                onMenu(t);
              }}
              style={styles.more}
            >
              <Text style={{ color: color.muted, fontSize: 20, lineHeight: 22 }}>•••</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {t.theory ? <Text style={styles.body}>{t.theory}</Text> : null}
      {t.evidence?.length ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => {
              tap();
              setOpen((o) => !o);
            }}
            style={styles.why}
          >
            <Text style={styles.whyText}>{open ? 'Hide the evidence' : 'What fans point to'}</Text>
          </Pressable>
          {open
            ? t.evidence.map((e) => (
                <View key={e} style={styles.bullet}>
                  <Text style={styles.dot}>•</Text>
                  <Text style={styles.bulletText}>{e}</Text>
                </View>
              ))
            : null}
        </>
      ) : null}

      <View style={styles.opts} accessibilityRole="radiogroup">
        {choices.map((c) => {
          const sel = mine === c.value;
          const bg = sel ? (c.kind === 'yes' ? color.green : c.kind === 'no' ? color.red : color.ink) : color.card2;
          const fg = sel ? (c.kind === 'yes' ? color.onGreen : c.kind === 'no' ? '#fff' : color.bg) : color.text;
          return (
            <Pressable
              key={c.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: sel, disabled: locked }}
              accessibilityHint={sel && !locked ? 'Tap again to clear your vote' : undefined}
              disabled={locked}
              onPress={() => onVote(t.id, sel ? null : c.value)}
              style={({ pressed }) => [
                styles.opt,
                t.type === 'believe' && { flex: 1 },
                { backgroundColor: bg, borderColor: sel ? bg : color.border, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text style={[styles.optText, { color: fg }, sel && { fontFamily: font.bodyBold }, t.type === 'believe' && { textAlign: 'center' }]}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {locked ? <Split theory={t} votes={votes} /> : null}
      {r != null ? <Outcome theory={t} value={r} mine={mine} /> : null}
    </View>
  );
});

function Stamp({ theory, value }: { theory: Theory; value: string }) {
  const kind = stampFor(theory, value);
  const c = { confirmed: color.green, busted: color.red, mystery: color.muted, answered: color.gold }[kind];
  const label = { confirmed: 'CONFIRMED', busted: 'BUSTED', mystery: 'STILL A MYSTERY', answered: 'ANSWERED' }[kind];
  return (
    <View style={[styles.stamp, { borderColor: c }]} accessible accessibilityLabel={label.toLowerCase()}>
      <Text style={[styles.stampText, { color: c }]}>{label}</Text>
    </View>
  );
}

function Split({ theory, votes }: { theory: Theory; votes: VoteMap }) {
  const s = splitFor(theory, votes);
  if (s.total === 0) return <Muted style={{ marginTop: 10, fontSize: 12 }}>Nobody voted on this one.</Muted>;
  if (s.kind === 'believe') {
    return (
      <View style={{ marginTop: 10 }} accessible accessibilityLabel={`Crew: ${s.yes} buying, ${s.no} not`}>
        <Muted style={{ fontSize: 12 }}>Crew: {s.yes} buying · {s.no} not</Muted>
        <View style={styles.bar}>
          <View style={{ flex: s.yes, backgroundColor: color.green }} />
          <View style={{ flex: s.no, backgroundColor: color.red }} />
        </View>
      </View>
    );
  }
  const top = s.options.slice(0, 3);
  return (
    <View style={{ marginTop: 10 }}>
      <Muted style={{ fontSize: 12, marginBottom: 4 }}>Crew picks</Muted>
      {top.map((o) => (
        <View key={o.option} style={{ marginBottom: 4 }}>
          <Text style={{ fontSize: 13 }} numberOfLines={2}>
            {o.option} <Text style={{ color: color.muted, fontSize: 13 }}>· {o.count}</Text>
          </Text>
          <View style={styles.bar}>
            <View style={{ flex: o.count, backgroundColor: color.gold }} />
            <View style={{ flex: s.total - o.count }} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Outcome({ theory, value, mine }: { theory: Theory; value: string; mine: string | undefined }) {
  return (
    <View style={styles.answer}>
      {theory.type === 'pick' ? (
        <Text style={{ fontSize: 14 }}>
          Answer: <Text style={{ color: color.gold, fontFamily: font.bodyBold, fontSize: 14 }}>{resultLabel(theory, value)}</Text>
        </Text>
      ) : null}
      {value === UNCLEAR ? (
        <Muted>No call either way</Muted>
      ) : mine == null ? (
        <Muted>You didn't vote</Muted>
      ) : mine === value ? (
        <Text style={[styles.tag, { color: color.green }]}>You called it</Text>
      ) : (
        <Text style={[styles.tag, { color: color.red }]}>You missed this one</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.card, borderColor: color.border, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10 },
  title: { fontFamily: font.bodyBold, color: color.ink, fontSize: 17, lineHeight: 23 },
  body: { marginTop: 6, fontSize: 15 },
  byRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  link: { color: color.red, fontSize: 13, fontFamily: font.bodySemi },
  more: { minWidth: TAP, minHeight: 32, alignItems: 'flex-end', justifyContent: 'center' },
  why: { minHeight: TAP, justifyContent: 'center', alignSelf: 'flex-start' },
  whyText: { color: color.gold, fontSize: 14, fontFamily: font.bodySemi },
  bullet: { flexDirection: 'row', gap: 8, marginBottom: 4, paddingRight: 4 },
  dot: { color: color.muted, fontSize: 14 },
  bulletText: { flex: 1, fontSize: 14, lineHeight: 20 },
  opts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  opt: { minHeight: TAP, borderWidth: 1, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 10, justifyContent: 'center' },
  optText: { fontSize: 14, lineHeight: 19 },
  bar: { flexDirection: 'row', height: 6, borderRadius: 99, overflow: 'hidden', backgroundColor: color.card2, marginTop: 4 },
  stamp: {
    position: 'absolute',
    top: 12,
    right: 12,
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    transform: [{ rotate: '5deg' }],
    zIndex: 2,
    maxWidth: 110,
  },
  stampText: { fontFamily: font.head, fontSize: 14, letterSpacing: 1.2, textAlign: 'center', lineHeight: 18 },
  answer: { marginTop: 10, gap: 2 },
  tag: { fontFamily: font.bodyBold, fontSize: 14 },
});
