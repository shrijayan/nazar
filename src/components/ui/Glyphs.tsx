import Svg, { Circle, Path } from 'react-native-svg';

type Props = { color: string; size?: number };

const line = { fill: 'none', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Shapes are the design's own SVG paths. */
export function GlassesGlyph({ color, size = 28 }: Props) {
  return (
    <Svg width={size} height={size / 2} viewBox="0 0 28 14">
      <Circle cx={7} cy={7} r={5.5} stroke={color} {...line} />
      <Circle cx={21} cy={7} r={5.5} stroke={color} {...line} />
      <Path d="M12.5 6q1.5-1.5 3 0" stroke={color} {...line} />
    </Svg>
  );
}

export function HomeGlyph({ color, size = 22 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" stroke={color} {...line} />
    </Svg>
  );
}

export function TrendGlyph({ color, size = 22 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 18l5-6 4 3 7-9" stroke={color} {...line} />
    </Svg>
  );
}

export function VoiceGlyph({ color, size = 24 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 10v4M9.5 6v12M14 9v6M18.5 4v16" stroke={color} {...line} strokeWidth={2.2} />
    </Svg>
  );
}

export function CheckGlyph({ color, size = 16 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} {...line} strokeWidth={2.4} />
    </Svg>
  );
}
