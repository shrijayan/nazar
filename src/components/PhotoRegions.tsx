import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type } from '../design/tokens';
import type { DishCandidate, Identification, MatchKind, PhotoRecord, RankerKind, Region } from '../types/pipeline';

const kindNote: Record<MatchKind, string> = {
  exact: '',
  proxy: ' (approx. match)',
  none: ' (no nutrition data yet)',
};

const named = (c: DishCandidate) => `${c.label}${kindNote[c.kind]}`;

/** Probe scores are probabilities, so a percentage reads naturally; kNN similarities are not. */
const scored = (c: DishCandidate, ranker: RankerKind) =>
  ranker === 'probe' ? `${named(c)} ${Math.round(c.score * 100)}%` : `${named(c)} ${c.score.toFixed(3)}`;

const dropNote = { 'not-food': 'not food', fragment: 'part of a bigger item' } as const;

function headline(found: Identification | undefined): string {
  const [first, second] = found?.candidates ?? [];
  if (!found || !first) return 'No match';
  if (found.dropped) return `Dropped · ${dropNote[found.dropped]} (food ${Math.round(found.foodScore * 100)}%)`;
  const guess = found.ambiguous && second ? `${named(first)}  or  ${named(second)}` : named(first);
  return found.lowConfidence ? `Not sure · closest: ${guess}` : guess;
}

type Props = {
  photo: PhotoRecord;
  regions: readonly Region[];
  identifications: readonly Identification[];
  note: string;
};

/** One photo with its food regions outlined and the shortlist for each. */
export function PhotoRegions({ photo, regions, identifications, note }: Props) {
  const [width, setWidth] = useState(0);
  const scale = width / photo.image.width;
  return (
    <View style={styles.card}>
      <Text style={type.heading}>{photo.id}</Text>
      <Text style={type.caption}>{note}</Text>
      <View style={styles.frame} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Image source={{ uri: photo.workUri }} style={{ width, height: photo.image.height * scale }} />
        {regions.map((region, i) => (
          <View
            key={region.id}
            style={[
              styles.box,
              identifications.find((x) => x.regionId === region.id)?.dropped ? styles.droppedBox : null,
              {
                left: region.box.xmin * scale,
                top: region.box.ymin * scale,
                width: (region.box.xmax - region.box.xmin) * scale,
                height: (region.box.ymax - region.box.ymin) * scale,
              },
            ]}>
            <Text style={styles.tag}>R{i + 1}</Text>
          </View>
        ))}
      </View>
      {regions.map((region, i) => {
        const found = identifications.find((x) => x.regionId === region.id);
        return (
          <View key={region.id} style={styles.row}>
            <Text style={type.body}>
              <Text style={styles.bold}>R{i + 1} </Text>
              {headline(found)}
            </Text>
            <Text style={type.caption}>
              {found?.candidates.map((c) => scored(c, found.ranker)).join('  ·  ')}
            </Text>
          </View>
        );
      })}
      {regions.length === 0 && <Text style={type.caption}>No food regions found in this photo.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.plane, borderRadius: radius.md, padding: space.md, marginBottom: space.md },
  frame: { marginVertical: space.sm, borderRadius: radius.sm, overflow: 'hidden' },
  box: { position: 'absolute', borderWidth: 2, borderColor: colors.mint },
  droppedBox: { borderWidth: 1, borderColor: colors.soft, borderStyle: 'dashed' },
  tag: { backgroundColor: colors.navy, color: '#fff', fontSize: 11, fontWeight: '700', paddingHorizontal: 4, alignSelf: 'flex-start' },
  row: { paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.line },
  bold: { fontWeight: '700' },
});
