import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { DishLabels, type DishShape } from '../components/ui/DishLabels';
import { CheckGlyph, VoiceGlyph } from '../components/ui/Glyphs';
import { CropThumb } from '../components/ui/CropThumb';
import { colors, inset, radius, space, tint } from '../design/tokens';
import { useCountUp } from '../hooks/useCountUp';
import { itemBox, mealPhoto } from '../services/mealView.service';
import type { Meal } from '../types/meal';
import type { PipelineResult } from '../types/pipeline';
import { int, mealName } from '../utils/display';

type Props = { meal: Meal; plates: number; result: PipelineResult; onOpen: () => void };

const MAX_PHOTO_HEIGHT = 340;

/** The reveal after a run: each recognised dish is outlined in turn while the energy range counts up. */
export function CaptureScreen({ meal, plates, result, onOpen }: Props) {
  const photo = mealPhoto(meal, result);
  const [width, setWidth] = useState(0);
  const [started, setStarted] = useState(false);
  const low = useCountUp(started ? meal.totals.kcal.low : 0, 1200);
  const high = useCountUp(started ? meal.totals.kcal.high : 0, 1200);

  useEffect(() => {
    setStarted(true);
  }, []);

  const fit = photo ? Math.min(width / photo.image.width, MAX_PHOTO_HEIGHT / photo.image.height) : 0;
  const shown = photo ? { width: photo.image.width * fit, height: photo.image.height * fit } : { width: 0, height: 0 };
  const shapes: DishShape[] = meal.items.flatMap((item) => {
    const box = itemBox(item, result);
    if (!box) return [];
    return [
      {
        key: item.regionId,
        label: item.label,
        cx: ((box.xmin + box.xmax) / 2) * fit,
        cy: ((box.ymin + box.ymax) / 2) * fit,
      },
    ];
  });
  const seconds = result.trace.reduce((ms, t) => ms + t.ms, 0) / 1000;
  const dishes = meal.items.length;
  const name = mealName(meal.createdAt);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.pill}>
        <View style={styles.pillDot} />
        <Text style={styles.pillText}>On device</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.quote}>
          <VoiceGlyph color={colors.mint} />
          <Text style={styles.quoteText}>“Hey Buddy, log my {name.toLowerCase()}”</Text>
        </View>

        <View style={styles.finder} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 2 * space.md)}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
          {photo && width > 0 && (
            <View style={shown}>
              <Image source={{ uri: photo.workUri }} style={[shown, styles.photo]} />
              <DishLabels width={shown.width} height={shown.height} dishes={shapes} />
            </View>
          )}
        </View>

        <Text style={styles.caption}>
          {name} · {dishes} dish{dishes === 1 ? '' : 'es'}
          {plates > 1 ? ` · 1 of ${plates} plates` : ''}
        </Text>
        <View style={styles.numbers}>
          <Text style={styles.range} numberOfLines={1} adjustsFontSizeToFit>
            {int(low)}
            <Text style={styles.dash}>–</Text>
            {int(high)}
          </Text>
          <Text style={styles.kcal}>kcal</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
          {meal.items.map((item) => (
            <CropThumb
              key={item.regionId}
              uri={photo?.workUri}
              photo={photo?.image}
              box={itemBox(item, result)}
              size={44}
              label={item.label}
              ring={colors.mint}
            />
          ))}
        </ScrollView>
        <View style={styles.done}>
          <CheckGlyph color={colors.mint} />
          <Text style={styles.doneText}>Read · offline · {seconds.toFixed(1)} s</Text>
        </View>
      </ScrollView>
      <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
        <Text style={styles.openText}>Open meal</Text>
      </Pressable>
    </View>
  );
}

const CORNER = 18;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: tint.night, paddingTop: inset.top - space.lg, paddingHorizontal: space.xl, paddingBottom: inset.bottom + space.sm },
  pill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: tint.onNavyTrack },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.mint },
  pillText: { fontSize: 13, fontWeight: '600', color: tint.white },
  content: { paddingTop: space.lg, paddingBottom: space.lg, gap: space.md },
  quote: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  quoteText: { fontSize: 18, color: tint.white, opacity: 0.92 },
  finder: { padding: space.md, alignItems: 'center', justifyContent: 'center', minHeight: 220 },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: tint.onNavySoft },
  tl: { left: 0, top: 0, borderLeftWidth: 1.5, borderTopWidth: 1.5 },
  tr: { right: 0, top: 0, borderRightWidth: 1.5, borderTopWidth: 1.5 },
  bl: { left: 0, bottom: 0, borderLeftWidth: 1.5, borderBottomWidth: 1.5 },
  br: { right: 0, bottom: 0, borderRightWidth: 1.5, borderBottomWidth: 1.5 },
  photo: { borderRadius: 18 },
  caption: { fontSize: 14, color: tint.onNavySoft, marginTop: space.sm },
  numbers: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  range: { flexShrink: 1, fontSize: 62, fontWeight: '300', letterSpacing: -2, color: tint.white, fontVariant: ['tabular-nums'] },
  dash: { color: tint.onNavySoft },
  kcal: { fontSize: 15, color: tint.onNavySoft },
  thumbs: { gap: 6 },
  done: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: 'rgba(17,218,172,0.12)', borderWidth: 1, borderColor: 'rgba(17,218,172,0.3)' },
  doneText: { fontSize: 14, color: tint.white },
  open: { height: 58, borderRadius: radius.pill, backgroundColor: tint.white, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  openText: { fontSize: 17, fontWeight: '700', color: colors.navy },
});
