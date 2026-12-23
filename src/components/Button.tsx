import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, space } from '../design/tokens';

type Props = { label: string; onPress: () => void; variant?: 'primary' | 'secondary'; disabled?: boolean };

export function Button({ label, onPress, variant = 'primary', disabled }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.base, primary ? styles.primary : styles.secondary, disabled && styles.disabled]}>
      <Text style={[styles.label, { color: primary ? '#fff' : colors.navy }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flex: 1, paddingVertical: space.md, borderRadius: radius.pill, alignItems: 'center', borderWidth: 2, borderColor: colors.navy },
  primary: { backgroundColor: colors.navy },
  secondary: { backgroundColor: colors.background },
  disabled: { opacity: 0.4 },
  label: { fontSize: 15, fontWeight: '700' },
});
