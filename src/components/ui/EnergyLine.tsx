import { View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { colors, tint } from '../../design/tokens';
import { int } from '../../utils/display';

export type EnergyPoint = { readonly date: string; readonly kcal: number; readonly logged: boolean };

type Props = { points: readonly EnergyPoint[]; target: number; band: number };

// The design's chart box and vertical scale: 79%..127% of target across 140 units.
const W = 366;
const H = 176;
const BASE = 156;

type XY = readonly [number, number];

/** Catmull-Rom style smoothing, as in the design. */
function smooth(p: readonly XY[]): string {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[i];
    const c = p[i + 1];
    const e = p[Math.min(p.length - 1, i + 2)];
    d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return d;
}

/** Energy per day as a line against the target band; days not logged break the line. */
export function EnergyLine({ points, target, band }: Props) {
  const n = Math.max(2, points.length);
  const x = (i: number) => 8 + (i * (W - 16)) / (n - 1);
  const y = (v: number) => Math.max(6, Math.min(BASE, 152 - ((v / target - 0.79) / 0.48) * 140));
  const segments: XY[][] = [];
  let run: XY[] = [];
  points.forEach((p, i) => {
    if (p.logged) run.push([x(i), y(p.kcal)]);
    else if (run.length) {
      segments.push(run);
      run = [];
    }
  });
  if (run.length) segments.push(run);
  const inBand = (v: number) => Math.abs(v - target) <= target * band;
  const last = points[points.length - 1];
  const weeks = Math.max(1, Math.round(points.length / 7));

  return (
    <View style={{ aspectRatio: W / H }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.navy} stopOpacity={0.07} />
            <Stop offset="1" stopColor={colors.navy} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={y(target * (1 + band))} width={W} height={y(target * (1 - band)) - y(target * (1 + band))} rx={6} fill={tint.mintSoft} />
        <Line x1={0} x2={W} y1={y(target)} y2={y(target)} stroke={colors.mint} strokeWidth={1} strokeDasharray={[3, 4]} />
        <SvgText x={4} y={y(target * (1 + band)) - 7} fontSize={10} fill={colors.soft}>
          {`Target ${int(target)} ± ${Math.round(band * 100)}%`}
        </SvgText>
        {Array.from({ length: weeks }, (_, w) => (
          <SvgText key={w} x={x(w * 7)} y={H - 4} fontSize={10} fill={colors.soft}>
            {`Week ${w + 1}`}
          </SvgText>
        ))}
        {segments.map((seg, i) =>
          seg.length === 1 ? (
            <Circle key={i} cx={seg[0][0]} cy={seg[0][1]} r={2.2} fill={colors.navy} />
          ) : (
            [
              <Path key={`a${i}`} d={`${smooth(seg)}L${seg[seg.length - 1][0]} ${BASE}L${seg[0][0]} ${BASE}Z`} fill="url(#area)" />,
              <Path key={`l${i}`} d={smooth(seg)} fill="none" stroke={colors.navy} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />,
            ]
          )
        )}
        {points.map((p, i) =>
          p.logged && !inBand(p.kcal) ? (
            <Circle key={p.date} cx={x(i)} cy={y(p.kcal)} r={3.4} fill={tint.white} stroke={colors.navy} strokeWidth={1.6} />
          ) : null
        )}
        {last?.logged && (
          <Circle cx={x(points.length - 1)} cy={y(last.kcal)} r={5.5} fill={colors.teal} stroke={tint.white} strokeWidth={2} />
        )}
      </Svg>
    </View>
  );
}
