// format.ts - one way to write a date everywhere in the app: "3 Oct 2026".
// The data keeps YYYY-MM-DD; only the screen text changes.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-10-03" -> "3 Oct 2026". Text that is not a date comes back as it was. */
export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : iso;
}

/** Two dates as one range, without repeating a shared year: "10 May to 7 Jun 2026". */
export function formatRange(from: string, to: string): string {
  if (from === to) return formatDate(from);
  const a = formatDate(from);
  const b = formatDate(to);
  return from.slice(0, 4) === to.slice(0, 4) && a !== from ? `${a.slice(0, -5)} to ${b}` : `${a} to ${b}`;
}
