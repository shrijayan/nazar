import { useRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, inset, radius, round, space, tint, type } from '../../design/tokens';
import { PrimaryButton } from './Controls';
import { HomeGlyph, TrendGlyph } from './Glyphs';

export type Tab = 'today' | 'trends';

type Props = {
  tab: Tab;
  onChange: (tab: Tab) => void;
  /** The add sheet is opened from Home's meal strip too, so its state lives above. */
  adding: boolean;
  onAdding: (open: boolean) => void;
  onTakePhoto: () => void; onChoosePhotos: () => void;
};

/** Floating bar: Today, the add action, Trends. Add opens a small sheet with the two photo sources. */
export function TabBar({ tab, onChange, adding, onAdding, onTakePhoto, onChoosePhotos }: Props) {
  const setAdding = onAdding;
  // iOS will not present the photo picker while this sheet is still on screen,
  // so the chosen action waits until the sheet has finished closing.
  const pending = useRef<(() => void) | null>(null);
  const runPending = () => {
    const run = pending.current;
    pending.current = null;
    run?.();
  };
  const pick = (run: () => void) => () => {
    pending.current = run;
    setAdding(false);
    if (Platform.OS !== 'ios') setTimeout(runPending, 350);
  };
  const item = (id: Tab, label: string, Glyph: typeof HomeGlyph) => {
    const on = tab === id;
    return (
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: on }}
        onPress={() => onChange(id)}
        style={[styles.tab, on && styles.tabOn]}>
        <Glyph color={on ? tint.white : colors.soft} />
      </Pressable>
    );
  };
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.bar}>
        {item('today', 'Today', HomeGlyph)}
        <Pressable accessibilityRole="button" accessibilityLabel="Add a meal" onPress={() => setAdding(true)} style={styles.add}>
          <Text style={styles.plus}>+</Text>
        </Pressable>
        {item('trends', 'Trends', TrendGlyph)}
      </View>
      <Modal visible={adding} transparent animationType="slide" onRequestClose={() => setAdding(false)} onDismiss={runPending}>
        <Pressable style={styles.scrim} onPress={() => setAdding(false)} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <Text style={type.heading}>Log a meal</Text>
          <View style={styles.actions}>
            <PrimaryButton label="Take photo" onPress={pick(onTakePhoto)} />
            <PrimaryButton label="Choose photos" variant="ghost" onPress={pick(onChoosePhotos)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: inset.bottom, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: 6,
    borderRadius: radius.pill,
    backgroundColor: tint.white,
    borderWidth: 1,
    borderColor: tint.hair,
    shadowColor: colors.navy,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  tab: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.navy },
  add: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mint },
  plus: { fontSize: 26, lineHeight: 30, fontWeight: '500', color: colors.navy },
  scrim: { flex: 1, backgroundColor: tint.scrim },
  sheet: { backgroundColor: tint.white, borderTopLeftRadius: round.xl, borderTopRightRadius: round.xl, padding: space.xl, paddingBottom: inset.bottom + space.xl, marginTop: -round.xl, gap: space.md },
  actions: { flexDirection: 'row', gap: space.sm },
});
