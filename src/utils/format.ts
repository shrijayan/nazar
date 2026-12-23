import type { Range } from '../types/meal';

/** Small amounts keep one decimal so 0.4 mg of iron does not read as 0. */
const round = (value: number) => (Math.abs(value) < 10 ? value.toFixed(1).replace(/\.0$/, '') : Math.round(value).toString());

/** "≈ 150 g (120–180)" */
export const approx = (range: Range, unit: string) =>
  `≈ ${round(range.mid)} ${unit} (${round(range.low)}–${round(range.high)})`;

/** "420–610 kcal" */
export const span = (range: Range, unit: string) => `${round(range.low)}–${round(range.high)} ${unit}`;
