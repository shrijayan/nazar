import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, display, round, space, tint } from '../../design/tokens';
import type { MealItem, PortionAnswer } from '../../types/meal';
import { int } from '../../utils/display';
import { Katori } from './Katori';

type Props = { item: MealItem; onAnswer: (choice: PortionAnswer) => void };

/** The log stores a portion answer as Full or Half; a bowl at least this full counts as Full. */
const FULL_FROM = 0.75;
const START_FILL = 0.75;
/** Spread left on the dish once the fill is known, for the live preview only. */
const PREVIEW_SPREAD = 0.06;

/**
 * The meal's one question, asked by dragging the bowl. The range under the
 * percentage is a live preview scaled from the dish's full-bowl estimate; the
 * saved numbers come from the pipeline once the answer is applied on release.
 */
export function KatoriCard({ item, onAnswer }: Props) {
  const [fill, setFill] = useState(START_FILL);
  const full = item.nutrients?.kcal.high ?? 0;
  const preview = { low: full * fill * (1 - PREVIEW_SPREAD), high: full * fill * (1 + PREVIEW_SPREAD) };
  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <Text style={styles.tag}>
          <Text style={styles.dot}>● </Text>One question
        </Text>
        <Text style={styles.title} numberOfLines={2}>
          {item.label} · how full?
        </Text>
        <Text style={styles.percent}>{Math.round(fill * 100)}%</Text>
        {full > 0 && (
          <Text style={styles.range}>
            {item.label} {int(preview.low)}–{int(preview.high)} kcal
          </Text>
        )}
      </View>
      <Katori fill={fill} onChange={setFill} onRelease={(f) => onAnswer(f >= FULL_FROM ? 'Full' : 'Half')} width={164} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: tint.yellowSoft, borderRadius: round.xl, padding: space.lg, paddingRight: space.sm },
  text: { flex: 1, gap: 2 },
  tag: { fontSize: 13, fontWeight: '600', color: colors.navy },
  dot: { color: colors.yellow },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5, color: colors.navy },
  percent: { ...display.giant, fontSize: 48, lineHeight: 56 },
  range: { fontSize: 13, color: colors.soft, fontVariant: ['tabular-nums'] },
});
