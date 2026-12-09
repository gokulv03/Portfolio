/**
 * Bengaluru and the countries travelled to, for the globe chapter. Each
 * country is marked at one point inside it (labelled by country only);
 * the trip visits them nearest first. Distances are great-circle from
 * Bengaluru, as the crow flies.
 */
export const HOME = { name: 'Bengaluru', lat: 12.97, lon: 77.59 }

const RAW = [
  { name: 'Spain', lat: 41.39, lon: 2.17 },
  { name: 'Italy', lat: 43.0, lon: 12.0 },
  { name: 'Poland', lat: 51.9, lon: 19.1 },
  { name: 'Hungary', lat: 47.5, lon: 19.04 },
  { name: 'Germany', lat: 50.2, lon: 9.8 },
  { name: 'Switzerland', lat: 46.8, lon: 8.2 },
  { name: 'Dubai', lat: 25.2, lon: 55.27 },
  { name: 'Croatia', lat: 44.6, lon: 15.9 },
]

const rad = (d) => (d * Math.PI) / 180
export const km = (a, b) => {
  const s = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(s))
}

export const PLACES = RAW.map((p) => ({ ...p, km: km(HOME, p) })).sort((a, b) => a.km - b.km)

const START = 0.14, SLOT = 0.094, FLY = 0.72

// the flight being flown (index into PLACES, -1 before the first), how far
// along it is (0..1), and how many places have been reached
export const tripAt = (p) => {
  const f = (p - START) / SLOT
  if (f < 0) return { i: -1, u: 0, since: 0, reached: 0 }
  const i = Math.min(PLACES.length - 1, Math.floor(f))
  const u = Math.min(1, (f - i) / FLY)
  // since: how long ago (0..1 of the pause) the current flight landed
  const since = Math.min(1, Math.max(0, (f - i - FLY) / (1 - FLY)))
  return { i, u, since, reached: i + (u >= 1 ? 1 : 0) }
}
