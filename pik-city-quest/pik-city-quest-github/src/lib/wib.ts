/** Date helpers pinned to Asia/Jakarta (WIB, UTC+7); mission schedules never use the device timezone. */
const TZ = 'Asia/Jakarta'
export function wibParts(d = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' })
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]))
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday)
  return { date: `${p.year}-${p.month}-${p.day}`, weekday } // weekday 0 = Sunday
}
