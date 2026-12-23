import { memo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import { colors, onboard } from '../../design/tokens';

const GAP = 12;
const HEIGHT = 108;
const LABEL_WIDTH = 48;

type Props = {
  min: number;
  max: number;
  /** Read once: after mount the scroll position is the source of truth. */
  initial: number;
  /** Must be stable, or every tick re-renders on each scroll frame. */
  onChange: (value: number) => void;
};

/** The design's ruler slider: the scale moves under a fixed needle and the value is where the needle sits. */
export const Ruler = memo(function Ruler({ min, max, initial, onChange }: Props) {
  const [width, setWidth] = useState(0);
  const last = useRef(initial);
  const start = useRef((Math.max(min, Math.min(max, initial)) - min) * GAP);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const value = Math.max(min, Math.min(max, min + Math.round(e.nativeEvent.contentOffset.x / GAP)));
    if (value === last.current) return;
    last.current = value;
    onChange(value);
  };

  const ticks = [];
  for (let v = min; v <= max; v += 1) {
    const major = v % 10 === 0;
    ticks.push(
      <View key={v} style={styles.cell}>
        <View style={[styles.tick, v % 5 === 0 && styles.tickMid, major && styles.tickMajor]} />
        {major && <Text style={styles.label}>{v}</Text>}
      </View>,
    );
  }

  return (
    <View style={styles.ruler} onLayout={onLayout}>
      {width > 0 && (
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={GAP}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          contentOffset={{ x: start.current, y: 0 }}
          // contentOffset is not honoured on every Android build; this lands the same place.
          onLayout={() => scroller.current?.scrollTo({ x: start.current, animated: false })}
          // The last cell's own width is trimmed so the scale stops with the final tick under the needle.
          contentContainerStyle={{ paddingLeft: width / 2, paddingRight: width / 2 - GAP }}>
          {ticks}
        </ScrollView>
      )}
      <View pointerEvents="none" style={styles.needle} />
      <View pointerEvents="none" style={styles.needleHead} />
    </View>
  );
});

const styles = StyleSheet.create({
  ruler: { height: HEIGHT, backgroundColor: onboard.tealWash, overflow: 'hidden' },
  cell: { width: GAP, height: HEIGHT },
  tick: { position: 'absolute', left: -0.75, bottom: 38, width: 1.5, height: 14, backgroundColor: onboard.tickMinor },
  tickMid: { height: 22 },
  tickMajor: { height: 38, backgroundColor: colors.navy },
  label: {
    position: 'absolute',
    left: -LABEL_WIDTH / 2,
    width: LABEL_WIDTH,
    bottom: 12,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '500',
    color: onboard.grey,
    fontVariant: ['tabular-nums'],
  },
  needle: {
    position: 'absolute',
    left: '50%',
    top: 0,
    width: 3,
    height: 74,
    marginLeft: -1.5,
    backgroundColor: colors.teal,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  // A triangle from borders: only the top border is coloured.
  needleHead: {
    position: 'absolute',
    left: '50%',
    top: 0,
    marginLeft: -7,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.teal,
  },
});
