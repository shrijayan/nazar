import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BuddyTile } from '../components/ui/BuddyCards';
import { EnergyLine } from '../components/ui/EnergyLine';
import { DotCalendar } from '../components/ui/DotCalendar';
import { colors, display, inset, radius, round, space, tint, type } from '../design/tokens';
import { useHistory } from '../hooks/useHistory';
import { ON_TARGET_BAND, summarise } from '../services/history.service';
import { MEASURES, describeDay, dotsFor, type Measure } from '../services/trendView.service';
import type { Targets } from '../types/profile';

const TAB_BAR_CLEARANCE = 96;

export function TrendsScreen({ targets }: { targets: Targets }) {
  const { history } = useHistory();
  const [measure, setMeasure] = useState<Measure>('energy');
  const [picked, setPicked] = useState<string | null>(null);
  const summary = history ? summarise(history, targets.kcal, targets.proteinG) : null;
  const selected = picked ?? history?.[history.length - 1]?.date ?? null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={display.screenTitle}>Trends</Text>
        {summary && summary.loggedDays > 0 && (
          <View style={styles.pill}>
            <View style={styles.pillDot} />
            <Text style={styles.pillText}>{summary.streak}-day streak</Text>
          </View>
        )}
      </View>

      {history && summary && summary.loggedDays === 0 && (
        <View style={styles.empty}>
          <Text style={type.heading}>Log a few meals to see trends</Text>
          <Text style={type.caption}>Energy and protein for each day will appear here.</Text>
        </View>
      )}

      {history && summary && summary.loggedDays > 0 && (
        <>
          <View style={styles.hero}>
            <Text style={styles.count}>{summary.insideDays}</Text>
            <View style={styles.heroText}>
              <Text style={styles.of}>of {history.length} days</Text>
              <Text style={styles.inside}>inside your range</Text>
            </View>
          </View>

          <EnergyLine
            target={targets.kcal}
            band={ON_TARGET_BAND}
            points={history.map((d) => ({ date: d.date, kcal: d.kcal.mid, logged: d.meals > 0 }))}
          />

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statNumber}>{(summary.meals / summary.loggedDays).toFixed(1)}</Text>
              <Text style={type.caption}>meals a day, on average</Text>
            </View>
            <View style={[styles.stat, styles.statDivider]}>
              <Text style={styles.statNumber}>
                {summary.loggedDays} of {history.length}
              </Text>
              <Text style={type.caption}>days logged</Text>
            </View>
          </View>

          <View style={styles.every}>
            <Text style={styles.everyTitle}>Every day</Text>
            <Text style={type.caption}>{describeDay(history.find((d) => d.date === selected), measure, targets)}</Text>
          </View>
          <View style={styles.segments}>
            {MEASURES.map((m) => (
              <Pressable
                key={m.value}
                accessibilityRole="button"
                accessibilityState={{ selected: m.value === measure }}
                onPress={() => setMeasure(m.value)}
                style={[styles.segment, m.value === measure && styles.segmentOn]}>
                <Text style={[styles.segmentText, m.value === measure && styles.segmentTextOn]}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
          <DotCalendar days={dotsFor(history, measure, targets)} selected={selected} onSelect={setPicked} />
          <BuddyTile title="Buddy noticed" body={summary.insight} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xl, paddingTop: inset.top, paddingBottom: inset.bottom + TAB_BAR_CLEARANCE, gap: space.lg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: tint.hair },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mint },
  pillText: { fontSize: 13, fontWeight: '600', color: colors.navy },
  empty: { borderWidth: 1, borderColor: tint.hair, borderRadius: round.xl, padding: space.xl, gap: space.xs, alignItems: 'center', marginTop: space.xl },
  hero: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg },
  count: { ...display.giant, fontSize: 112, lineHeight: 116, letterSpacing: -4 },
  heroText: { paddingBottom: space.lg },
  of: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, color: colors.navy },
  inside: { fontSize: 16, color: colors.soft },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: tint.hair },
  stat: { flex: 1, paddingVertical: space.lg },
  statDivider: { borderLeftWidth: 1, borderLeftColor: tint.hair, paddingLeft: space.lg },
  statNumber: { ...display.big, fontSize: 24 },
  every: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: space.sm },
  everyTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, color: colors.navy },
  segments: { flexDirection: 'row', backgroundColor: tint.track, borderRadius: radius.pill, padding: 4 },
  segment: { flex: 1, paddingVertical: space.sm + 2, borderRadius: radius.pill, alignItems: 'center' },
  segmentOn: { backgroundColor: tint.white },
  segmentText: { fontSize: 14, color: colors.soft },
  segmentTextOn: { fontWeight: '700', color: colors.navy },
});
