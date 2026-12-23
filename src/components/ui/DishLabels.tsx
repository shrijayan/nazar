import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, tint } from '../../design/tokens';

export type DishShape = {
  readonly key: string;
  readonly label: string;
  readonly cx: number;
  readonly cy: number;
};

type Props = { width: number; height: number; dishes: readonly DishShape[] };
type Placed = { readonly key: string; readonly label: string; left: number; top: number; readonly w: number };

const TAG_H = 26;
const GAP = 6;
const FADE_MS = 320;
const STAGGER_MS = 220;

const tagWidth = (label: string, max: number) => Math.min(max, 38 + label.length * 7.8);

const overlaps = (a: Placed, b: Placed) =>
  a.left < b.left + b.w + GAP && b.left < a.left + a.w + GAP && a.top < b.top + TAG_H + GAP && b.top < a.top + TAG_H + GAP;

/**
 * Puts each name on its dish, then slides any tag that would cover another one
 * down (or up, when there is no room below) until every name is readable.
 */
function place(dishes: readonly DishShape[], width: number, height: number): Placed[] {
  const placed: Placed[] = [];
  const maxTop = Math.max(0, height - TAG_H);
  for (const d of [...dishes].sort((a, b) => a.cy - b.cy)) {
    const w = tagWidth(d.label, width);
    const tag: Placed = {
      key: d.key,
      label: d.label,
      w,
      left: Math.min(Math.max(0, d.cx - w / 2), Math.max(0, width - w)),
      top: Math.min(Math.max(0, d.cy - TAG_H / 2), maxTop),
    };
    const start = tag.top;
    while (tag.top <= maxTop && placed.some((p) => overlaps(tag, p))) tag.top += 4;
    if (tag.top > maxTop) {
      tag.top = start;
      while (tag.top >= 0 && placed.some((p) => overlaps(tag, p))) tag.top -= 4;
      tag.top = Math.max(0, tag.top);
    }
    placed.push(tag);
  }
  return placed;
}

/** The name of each recognised dish, fading in one after another on the photo. */
export function DishLabels({ width, height, dishes }: Props) {
  const tags = place(dishes, width, height);
  const shown = useRef(tags.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    Animated.stagger(
      STAGGER_MS,
      shown.map((v) => Animated.timing(v, { toValue: 1, duration: FADE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }))
    ).start();
  }, [shown]);

  return (
    <View style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      {tags.map((t, i) => (
        <Animated.View key={t.key} style={[styles.tag, { left: t.left, top: t.top, width: t.w, opacity: shown[i] ?? 1 }]}>
          <View style={styles.dot} />
          <Text style={styles.text} numberOfLines={1}>
            {t.label}
          </Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    position: 'absolute',
    height: TAG_H,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,31,0.82)',
    borderWidth: 1,
    borderColor: tint.onNavyTrack,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mint },
  text: { flexShrink: 1, fontSize: 12, fontWeight: '600', color: tint.white },
});
