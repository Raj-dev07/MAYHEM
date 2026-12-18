export const tile = 192,
  limit = 8000,
  block = 96
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const fract = (v: number) => v - Math.floor(v)
export const hash = (x: number, z = 0) => fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453)
export const grid = (x: number) => x - Math.round(x / block) * block
const rect = (x: number, z: number, w: number, d: number) => Math.min(w - Math.abs(x), d - Math.abs(z))
export function coast(x: number, z: number) {
  const west = Math.min(14 - x, x + 2020, 1750 - z, z + 2050)
  const east = rect(x - 1030, z + 442, 780, 1570)
  const north = rect(x, z + 1370, 1250, 1090)
  const bay = rect(x - 140, z + 129, 170, 48)
  const islands = Math.max(
    2470 - Math.hypot(x - 4700, z + 750),
    2180 - Math.hypot(x + 4850, z + 920),
    1890 - Math.hypot(x - 1800, z - 4950),
    1550 - Math.hypot(x + 3410, z - 4850),
    1780 - Math.hypot(x + 640, z + 5270),
  )
  return Math.max(
    west,
    east,
    north,
    bay,
    islands + 100 * Math.sin(x * 0.009) * Math.sin(z * 0.006) + 65 * Math.sin((x + z) * 0.017),
  )
}
export const city = (x: number, z: number) =>
  Math.abs(x) < 1825 && z < 1537 && z > -2017 && coast(x, z) > 0
export function zone(x: number, z: number) {
  if (Math.abs(x) < 1900 && z > -2500 && z < 1800) {
    if (x < -960) return z < -600 ? 'Northpoint' : 'Garden Heights'
    if (x > 950) return 'Port Cobalt'
    if (z < -270 || x > 200) return 'Solara City'
    return x < -260 ? 'Vista Park' : 'Sunset Bay'
  }
  if (x > 2300 && z < 2100) return 'Eastwind International'
  if (z < -3000) return 'Atlas Air Base'
  if (x < -2600 && z < 1800) return 'Verdant Ridge'
  if (z > 2600) return x < 0 ? 'Isla Luna' : 'Coral Cay'
  return 'Azure Strait'
}
export const places: [string, number, number][] = [
  ['Sunset Bay', 3, 35],
  ['Solara City', 384, -480],
  ['Skybridge', 2016, -768],
  ['Eastwind Airport', 4608, -768],
  ['Port Cobalt', 1728, 384],
  ['Atlas Air Base', -672, -5280],
  ['Verdant Ridge', -4800, -768],
  ['Isla Luna', -3360, 4896],
  ['Coral Cay', 1824, 4896],
  ['Marina', 9, 86],
  ['Central Hospital', -384, -384],
  ['Police HQ', -192, -768],
  ['Vista Mall', -576, 192],
  ['Apex Garage', -96, 96],
  ['Hill Villas', -1248, 192],
  ['Fuel Stop', -288, 0],
  ['Tidal Causeway', 0, 2112],
  ['Ridge Tunnel', -3870, -768],
]
export function highway(x: number, z: number) {
  return (
    (Math.abs(z + 768) < 11 && Math.abs(x) < 5800) ||
    (Math.abs(x + 672) < 11 && z < 0 && z > -6000) ||
    (Math.abs(x) < 11 && z > 0 && z < 4896) ||
    (Math.abs(z - 4896) < 11 && x >= -3456 && x < 1900)
  )
}
export const runway = (x: number, z: number) =>
  (Math.abs(x - 4608) < 34 && Math.abs(z + 768) < 1190) ||
  (Math.abs(x + 672) < 34 && Math.abs(z + 5280) < 720)
export function road(x: number, z: number) {
  return (
    highway(x, z) || runway(x, z) || (city(x, z) && (Math.abs(grid(x)) < 9 || Math.abs(grid(z)) < 9))
  )
}
export function ground(x: number, z: number) {
  const c = coast(x, z)
  const elevation = clamp((c - 40) / 420) * clamp(Math.max(Math.abs(x) - 2000, Math.abs(z) - 2400) / 700)
  const hills =
    elevation * (80 + 70 * Math.sin(x * 0.005) * Math.cos(z * 0.004) + 26 * Math.sin((x + z) * 0.013))
  const corridor = Math.min(
    Math.abs(z + 768),
    Math.abs(x + 672),
    Math.abs(z - 4896),
    Math.abs(x),
    Math.abs(x - 4608),
  )
  return Math.max(-58, Math.min(2.95, c * 0.27 + 1.3)) + hills * clamp((corridor - 55) / 250)
}
export function deck(x: number, z: number) {
  if (Math.abs(x) < 12 && z > 1750 && z < 3350)
    return 3 - 2.95 * clamp(Math.min(z - 1750, 3350 - z) / 120)
  return 3
}
export function surface(x: number, z: number) {
  return road(x, z) ? deck(x, z) : ground(x, z)
}
export type Building = { x: number; z: number; w: number; d: number; h: number; t: number }
export function district(i: number, j: number) {
  const buildings: Building[] = []
  for (let u = 0; u < 2; u++)
    for (let v = 0; v < 2; v++) {
      const a = i * tile + u * block,
        b = j * tile + v * block
      for (let n = 0; n < 4; n++) {
        const x = a + 31 + (n % 2) * 34,
          z = b + 31 + Math.floor(n / 2) * 34
        if (x > 1680 && z > 288 && z < 480) continue
        if (
          !city(x, z) ||
          coast(x, z) < 17 ||
          runway(x, z) ||
          (a === -96 && b === 0) ||
          (a === -96 && b === 96) ||
          (a === -288 && b === 0)
        )
          continue
        let t = hash(x, z),
          h = 5 + t * 8
        if ((x > 250 && x < 990) || (z < -300 && x > -800))
          h = 15 + t * t * 99 + (hash(z, x) > 0.93 ? 65 : 0)
        if (x > 250 && z > -204) h *= 0.5
        if (places.slice(10, 16).some(([, px, pz]) => px === a && pz === b)) continue
        if (x > 960) h = 6 + t * 16
        buildings.push({ x, z, w: 21 + hash(x, 1 + z) * 10, d: 21 + hash(z + 2, x) * 10, h, t })
      }
    }
  return buildings
}
