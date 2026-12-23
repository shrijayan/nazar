import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors, space, tint, type } from '../../design/tokens';
import { MICRO_REFERENCE } from '../../services/mealView.service';
import type { Nutrients } from '../../types/meal';

const SIZE = 46;
const STROKE = 3.5;
const R = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * R;

/** Share of a general daily reference this meal gives, as an arc from twelve o'clock. */
export function MicroRings({ totals }: { totals: Nutrients }) {
  return (
    <View style={styles.row}>
      {MICRO_REFERENCE.map((m) => {
        const share = totals[m.key].mid / m.daily;
        const arc = LENGTH * Math.max(0, Math.min(1, share));
        // Sodium is the one to keep an eye on, so it is inked darker as in the design.
        const stroke = m.key === 'sodium_mg' ? colors.navy : colors.teal;
        return (
          <View key={m.key} style={styles.cell}>
            <View style={styles.ringBox}>
              <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
                <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={tint.track} strokeWidth={STROKE} fill="none" />
                <Circle
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={R}
                  stroke={stroke}
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                  strokeDasharray={[arc, LENGTH]}
                  fill="none"
                  transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                />
              </Svg>
              <Text style={styles.share}>{Math.round(share * 100)}%</Text>
            </View>
            <Text style={type.caption}>{m.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { flex: 1, alignItems: 'center', gap: space.sm },
  ringBox: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  share: { fontSize: 12, fontWeight: '700', color: colors.navy, fontVariant: ['tabular-nums'] },
});
