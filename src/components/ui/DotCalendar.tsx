import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, space, tint } from '../../design/tokens';

export type DayDot = {
  readonly date: string;
  /** Share of the day's target reached, 0 when nothing was logged. */
  readonly share: number;
  readonly logged: boolean;
  /** False paints the dot grey: logged, but outside the range for this measure. */
  readonly inside: boolean;
};

type Props = { days: readonly DayDot[]; selected: string | null; onSelect: (date: string) => void };

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const CELL = 40;

/** Monday-first column of a YYYY-MM-DD local date. */
const column = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return (new Date(y, m - 1, d).getDay() + 6) % 7;
};

/** One dot per day in calendar columns: the bigger the dot, the closer to that day's target. */
export function DotCalendar({ days, selected, onSelect }: Props) {
  const lead = days.length > 0 ? column(days[0].date) : 0;
  const cells: (DayDot | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  return (
    <View style={styles.grid}>
      {WEEKDAYS.map((d, i) => (
        <Text key={i} style={styles.weekday}>
          {d}
        </Text>
      ))}
      {cells.map((day, i) => {
        if (!day) return <View key={i} style={styles.cell} />;
        const size = day.logged ? 12 + Math.min(1, day.share) * 16 : 0;
        return (
          <Pressable key={day.date} accessibilityRole="button" accessibilityLabel={day.date} onPress={() => onSelect(day.date)} style={styles.cell}>
            <View style={[styles.ring, selected === day.date && styles.ringOn]}>
              <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: day.inside ? colors.teal : colors.line }} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, color: colors.soft },
  cell: { width: `${100 / 7}%`, height: CELL, alignItems: 'center', justifyContent: 'center' },
  ring: { width: CELL, height: CELL, borderRadius: CELL / 2, borderWidth: 1, borderColor: tint.hair, alignItems: 'center', justifyContent: 'center' },
  ringOn: { borderWidth: 2, borderColor: colors.navy },
});
