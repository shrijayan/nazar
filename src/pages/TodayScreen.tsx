import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BuddyTile, LearnedRow, LearnedSheet } from '../components/ui/BuddyCards';
import { GlassesGlyph } from '../components/ui/Glyphs';
import { EnergyHero } from '../components/ui/EnergyHero';
import { MacroRows, StreakTile } from '../components/ui/MacroRows';
import { MealStrip } from '../components/ui/MealStrip';
import { colors, display, inset, radius, space, tint, type } from '../design/tokens';
import { useHistory } from '../hooks/useHistory';
import { summarise } from '../services/history.service';
import { emptyNutrients } from '../services/nutrition.service';
import { pickNudge } from '../services/nudge.service';
import type { DayLog, DayTotals } from '../types/meal';
import type { LearnedItem, Targets } from '../types/profile';
import { longDate } from '../utils/display';

type Props = {
  targets: Targets;
  log: DayLog | null;
  totals: DayTotals | null;
  error: string | null;
  learned: readonly LearnedItem[];
  onForget: (id: string) => void;
  onAdd: () => void;
  onEditProfile: () => void;
};

const TAB_BAR_CLEARANCE = 96;

export function TodayScreen(props: Props) {
  const { targets, log, totals, error, learned } = props;
  const [sheet, setSheet] = useState(false);
  const eaten = totals?.nutrients ?? emptyNutrients();
  const nudge = pickNudge(totals, targets);
  const { history, refresh } = useHistory();
  const streak = history ? summarise(history, targets.kcal, targets.proteinG).streak : 0;
  // A newly saved meal can extend the streak, so history follows today's totals.
  useEffect(() => {
    refresh();
  }, [refresh, totals]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={display.screenTitle}>Today</Text>
          <Text style={type.caption}>{longDate()}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Profile and targets" onPress={props.onEditProfile} style={styles.profile} hitSlop={6}>
          <GlassesGlyph color={colors.navy} />
          <View style={styles.live} />
          <Text style={styles.profileText}>You</Text>
        </Pressable>
      </View>

      <EnergyHero energy={eaten.kcal} target={targets.kcal} />
      {error && <Text style={styles.error}>{error}</Text>}
      <MealStrip meals={log?.meals ?? []} onAdd={props.onAdd} />
      <View style={styles.pair}>
        <MacroRows
          rows={[
            { label: 'Protein', value: eaten.protein_g, target: targets.proteinG },
            { label: 'Carbs', value: eaten.carb_g, target: targets.carbG },
            { label: 'Fat', value: eaten.fat_g, target: targets.fatG },
          ]}
        />
        <StreakTile streak={streak} />
      </View>
      <BuddyTile title={nudge.title} body={nudge.body} aside={nudge.aside} />
      <LearnedRow count={learned.length} onPress={() => setSheet(true)} />

      <LearnedSheet visible={sheet} items={learned} onForget={props.onForget} onClose={() => setSheet(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingTop: inset.top, paddingBottom: inset.bottom + TAB_BAR_CLEARANCE, gap: space.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xs, marginBottom: space.xs },
  profile: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: tint.hair },
  live: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mint, marginLeft: space.sm, marginRight: 6 },
  profileText: { fontSize: 13, fontWeight: '600', color: colors.navy },
  pair: { flexDirection: 'row', gap: space.sm },
  error: { ...type.body, color: colors.danger },
});
