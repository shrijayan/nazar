import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, inset, radius, round, space, tint, type } from '../../design/tokens';
import type { LearnedItem } from '../../types/profile';

/** Buddy's one line for the day, or an acknowledgement after an answer. */
export function BuddyTile({ title, body, aside }: { title: string; body: string; aside?: string }) {
  return (
    <View style={styles.buddy}>
      <View style={styles.mark}>
        <View style={[styles.bar, { height: 8 }]} />
        <View style={[styles.bar, { height: 14 }]} />
        <View style={[styles.bar, { height: 20 }]} />
      </View>
      <View style={styles.grow}>
        <Text style={styles.title}>{title}</Text>
        <Text style={type.caption}>{body}</Text>
      </View>
      {aside ? <Text style={styles.aside}>{aside}</Text> : null}
    </View>
  );
}

export function LearnedRow({ count, onPress }: { count: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <Text style={styles.rowText}>
        Buddy has learned <Text style={styles.count}>{count}</Text> thing{count === 1 ? '' : 's'}
      </Text>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

type SheetProps = { visible: boolean; items: readonly LearnedItem[]; onForget: (id: string) => void; onClose: () => void };

export function LearnedSheet({ visible, items, onForget, onClose }: SheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.sheet}>
        <Text style={type.heading}>What Buddy has learned</Text>
        <ScrollView style={styles.list}>
          {items.length === 0 && (
            <Text style={[type.caption, styles.empty]}>Nothing yet. Answer a portion question and it is kept here.</Text>
          )}
          {items.map((item) => (
            <View key={item.id} style={styles.learned}>
              <Text style={[type.body, styles.grow]}>{item.text}</Text>
              <Pressable accessibilityRole="button" onPress={() => onForget(item.id)} hitSlop={8} style={styles.forget}>
                <Text style={styles.forgetText}>Forget</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  buddy: { flexDirection: 'row', alignItems: 'center', gap: space.lg, backgroundColor: tint.mintSoft, borderRadius: round.xl, padding: space.lg },
  mark: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: tint.white,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
    paddingBottom: 14,
  },
  bar: { width: 4, borderRadius: 2, backgroundColor: colors.navy },
  grow: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: colors.navy, marginBottom: 2 },
  aside: { fontSize: 15, fontWeight: '700', color: colors.navy, fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: tint.hair,
    borderRadius: round.lg,
    paddingVertical: space.lg,
    paddingHorizontal: space.lg,
  },
  rowText: { fontSize: 15, color: colors.navy },
  count: { fontWeight: '700' },
  chevron: { fontSize: 22, color: colors.soft },
  scrim: { flex: 1, backgroundColor: tint.scrim },
  sheet: {
    backgroundColor: tint.white,
    borderTopLeftRadius: round.xl,
    borderTopRightRadius: round.xl,
    padding: space.xl,
    paddingBottom: inset.bottom + space.xl,
    maxHeight: '70%',
    // Pulled over the scrim so the rounded corners sit on the dimmed screen.
    marginTop: -round.xl,
  },
  list: { marginTop: space.md },
  empty: { paddingVertical: space.lg },
  learned: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: tint.hair },
  forget: { paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: tint.hair },
  forgetText: { fontSize: 13, fontWeight: '700', color: colors.navy },
});
