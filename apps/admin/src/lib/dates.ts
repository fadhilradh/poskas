/** Tanggal bisnis memakai zona waktu resto (WIB). */
const TZ = 'Asia/Jakarta'

/** YYYY-MM-DD hari ini di WIB. */
export function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())
}

/** Tambah n hari ke tanggal YYYY-MM-DD (aritmetika kalender, tanpa zona waktu). */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const short = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const long = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** "12 Des" */
export const fmtShort = (date: string) => short.format(new Date(`${date}T00:00:00Z`))
/** "Sabtu, 12 Desember" */
export const fmtLong = (date: string) => long.format(new Date(`${date}T00:00:00Z`))
