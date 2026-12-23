type Span = { readonly low: number; readonly high: number };

export const int = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const intSpan = (r: Span) => (int(r.low) === int(r.high) ? int(r.low) : `${int(r.low)}–${int(r.high)}`);

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Saturday 19 Dec" */
export const longDate = (at: Date = new Date()) => `${DAYS[at.getDay()]} ${at.getDate()} ${MONTHS[at.getMonth()]}`;

/** "1:10 pm" */
export function clock(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  const h = at.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(at.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** Named by the hour it was eaten; the log itself has no fixed meal slots. */
export function mealName(iso: string): string {
  const h = new Date(iso).getHours();
  if (Number.isNaN(h)) return 'Meal';
  if (h < 11) return 'Breakfast';
  if (h < 16) return 'Lunch';
  if (h < 19) return 'Snack';
  return 'Dinner';
}
