import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, tint } from '../../design/tokens';
import type { Box } from '../../types/pipeline';

type Props = {
  uri: string | undefined;
  photo: { readonly width: number; readonly height: number } | undefined;
  box: Box | null;
  size: number;
  label: string;
  ring?: string;
};

/** A round crop of one dish from the plate photo; the dish initial when there is no photo or box. */
export function CropThumb({ uri, photo, box, size, label, ring = tint.hair }: Props) {
  const frame = { width: size, height: size, borderRadius: size / 2, borderColor: ring };
  if (!uri || !photo || !box) {
    return (
      <View style={[styles.frame, frame]}>
        <Text style={styles.initial}>{label.charAt(0).toUpperCase()}</Text>
      </View>
    );
  }
  const w = box.xmax - box.xmin;
  const h = box.ymax - box.ymin;
  // Scaled so the shorter side of the dish fills the circle, centred on the dish.
  const k = size / Math.max(1, Math.min(w, h));
  return (
    <View style={[styles.frame, frame]}>
      <Image
        source={{ uri }}
        style={{
          position: 'absolute',
          width: photo.width * k,
          height: photo.height * k,
          left: -(box.xmin + w / 2) * k + size / 2,
          top: -(box.ymin + h / 2) * k + size / 2,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', borderWidth: 1.5, backgroundColor: colors.plane, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 16, fontWeight: '700', color: colors.navy },
});
