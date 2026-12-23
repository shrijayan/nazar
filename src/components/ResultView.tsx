import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type } from '../design/tokens';
import type { PhotoGroup, PipelineResult } from '../types/pipeline';
import { PhotoRegions } from './PhotoRegions';
import { Section } from './Section';

const verdictText: Record<PhotoGroup['verdict'], string> = {
  single: 'One photo of this plate',
  'same-plate': 'Same plate, more than one angle',
  duplicate: 'Duplicate click, kept the sharper photo',
};

export function ResultView({ result }: { result: PipelineResult }) {
  const groupOf = (photoId: string) => result.groups.find((g) => g.photoIds.includes(photoId));
  return (
    <View>
      <Section label="Step 2 · Group" title={`${result.groups.length} plate${result.groups.length === 1 ? '' : 's'} found`}>
        {result.groups.map((group) => (
          <View key={group.id} style={styles.tile}>
            <Text style={type.body}>
              <Text style={styles.bold}>{group.id} </Text>
              {[...group.photoIds, ...group.droppedPhotoIds.map((id) => `${id} dropped`)].join(', ')}
            </Text>
            <Text style={type.caption}>
              {verdictText[group.verdict]}
              {group.similarity !== null ? ` · similarity ${group.similarity.toFixed(2)}` : ''}
            </Text>
          </View>
        ))}
      </Section>

      <Section label="Steps 3 and 4 · Split and identify" title="Food regions and their shortlists">
        {result.photos.map((photo) => (
          <PhotoRegions
            key={photo.id}
            photo={photo}
            regions={result.regions.filter((r) => r.photoId === photo.id)}
            identifications={result.identifications}
            note={
              photo.sharp
                ? `${groupOf(photo.id)?.id ?? 'Dropped as duplicate'} · sharpness ${photo.sharpness.toFixed(0)}`
                : `Blurred (sharpness ${photo.sharpness.toFixed(0)}), skipped`
            }
          />
        ))}
      </Section>

      <Section label="Trace" title="Time spent in each step">
        {result.trace.map((entry) => (
          <View key={entry.step} style={styles.traceRow}>
            <Text style={[type.body, styles.bold]}>{entry.step}</Text>
            <Text style={type.caption}>{entry.detail}</Text>
            <Text style={type.body}>{(entry.ms / 1000).toFixed(1)} s</Text>
          </View>
        ))}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: colors.plane, borderRadius: radius.md, padding: space.md, marginBottom: space.sm },
  traceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.line },
  bold: { fontWeight: '700' },
});
