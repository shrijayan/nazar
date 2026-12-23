import { StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';

import { colors, onboard } from '../../design/tokens';
import { Ruler } from './Ruler';

type Props = {
  value: number;
  unit: string;
  min: number;
  max: number;
  onChange: (value: number) => void;
  children?: ReactNode;
};

/** One measurement per screen: the giant number is the answer, the ruler is how it is set. */
export function NumberStep({ value, unit, min, max, onChange, children }: Props) {
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.number}>{value}</Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>
      <Ruler min={min} max={max} initial={value} onChange={onChange} />
      {children && <View style={styles.below}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', paddingHorizontal: onboard.gutter, marginBottom: 18 },
  number: { fontSize: 120, lineHeight: 124, fontWeight: '700', letterSpacing: -6, color: colors.navy, fontVariant: ['tabular-nums'] },
  unit: { marginLeft: 10, fontSize: 18, color: onboard.grey },
  below: { paddingHorizontal: onboard.gutter, marginTop: 26 },
});
