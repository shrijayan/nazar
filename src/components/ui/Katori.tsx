import { useMemo, useRef } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import { colors, tint } from '../../design/tokens';

type Props = {
  /** 0.25..1, how full the bowl is. */
  fill: number;
  onChange: (fill: number) => void;
  onRelease: (fill: number) => void;
  width?: number;
};

export const KATORI_MIN = 0.25;
// Geometry of the design: a 200×162 drawing whose liquid travels 88 units from full to empty.
const VIEW = { w: 200, h: 162, travel: 88 };
const CAVITY = 'M24 36H164C162 92 136 128 94 128C52 128 26 92 24 36Z';
const ink = { stroke: colors.navy, strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;

const clamp = (f: number) => Math.max(KATORI_MIN, Math.min(1, f));

/** The bowl the user drags to say how full it was: the liquid level and the knob follow the finger. */
export function Katori({ fill, onChange, onRelease, width = 176 }: Props) {
  const height = (width * VIEW.h) / VIEW.w;
  const live = useRef({ fill, start: fill, onChange, onRelease });
  live.current.fill = fill;
  live.current.onChange = onChange;
  live.current.onRelease = onRelease;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        // The card sits in a scroll view, which would otherwise take the vertical drag.
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          live.current.start = live.current.fill;
        },
        onPanResponderMove: (_, g) => {
          const perUnit = height / VIEW.h;
          live.current.onChange(clamp(live.current.start - g.dy / (VIEW.travel * perUnit)));
        },
        onPanResponderRelease: () => live.current.onRelease(live.current.fill),
        onPanResponderTerminate: () => live.current.onRelease(live.current.fill),
      }),
    [height]
  );

  const y = (1 - fill) * VIEW.travel;
  return (
    <View
      {...pan.panHandlers}
      accessibilityRole="adjustable"
      accessibilityLabel="How full was the bowl"
      accessibilityValue={{ min: 25, max: 100, now: Math.round(fill * 100) }}
      style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}>
        <Defs>
          <ClipPath id="cavity">
            <Path d={CAVITY} />
          </ClipPath>
        </Defs>
        <Path d={CAVITY} fill={tint.white} />
        <G clipPath="url(#cavity)">
          <G transform={`translate(0 ${y})`}>
            <Rect x={0} y={40} width={200} height={100} fill={colors.yellow} />
            <Ellipse cx={94} cy={40} rx={72} ry={5} fill="#ffe07a" />
          </G>
        </G>
        <Path d={CAVITY} {...ink} />
        <Path d="M14 36H174" {...ink} />
        <Path d="M72 136h44" {...ink} />
        <G stroke={colors.navy} strokeWidth={1.2} opacity={0.35}>
          <Path d="M180 40v88" />
          <Path d="M176 40h8M176 62h8M176 84h8M176 106h8M176 128h8" />
        </G>
        <G transform={`translate(0 ${y})`}>
          <Circle cx={180} cy={40} r={8} fill={colors.navy} />
          <Circle cx={180} cy={40} r={3} fill={tint.white} />
        </G>
      </Svg>
    </View>
  );
}
