import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { space, type } from '../design/tokens';

export function Section({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={type.label}>{label.toUpperCase()}</Text>
      <Text style={[type.heading, styles.title]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xl },
  title: { marginTop: space.xs, marginBottom: space.md },
});
