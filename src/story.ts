import { places, zone } from './atlas'
export type Point = [number, number, number?]
export type Job = {
  name: string
  story: string
  route: Point[]
  reward: number
  limit: number
  ride: number
}
export const jobs: Job[] = [
  {
    name: 'The first signal',
    story: 'Mira needs a relay chip. Follow the coast north to the transmitter.',
    route: [
      [3, -57],
      [3, -180],
      [3, -288],
    ],
    reward: 650,
    limit: 0,
    ride: 0,
  },
  {
    name: 'Grid runner',
    story: 'Race the power cut through Solara before the grid goes dark.',
    route: [
      [3, -192],
      [-192, -192],
      [-192, -384],
      [0, -384],
      [0, 0],
    ],
    reward: 1250,
    limit: 85,
    ride: 1,
  },
  {
    name: 'Last mile',
    story: 'Deliver spare batteries from Apex Garage to Central Hospital.',
    route: [
      [-96, 96],
      [-96, -384],
      [-384, -384],
    ],
    reward: 920,
    limit: 105,
    ride: 5,
  },
  {
    name: 'Night shift',
    story: 'Pick up engineer Ivo at Vista Mall and drive him to the relay.',
    route: [
      [-576, 192],
      [-576, -192],
      [0, -192],
    ],
    reward: 800,
    limit: 140,
    ride: 7,
  },
  {
    name: 'Blue streak',
    story: 'Win the marina time trial. Stay inside the bay.',
    route: [
      [87, -32],
      [158, -42],
      [210, 54],
      [114, 214],
      [40, 92],
    ],
    reward: 1040,
    limit: 64,
    ride: 19,
  },
  {
    name: 'Cloud line',
    story: 'Calibrate three airborne beacons. Fly through the rings.',
    route: [
      [4608, -622, 42],
      [4608, -1050, 83],
      [4608, -1660, 125],
    ],
    reward: 1450,
    limit: 75,
    ride: 17,
  },
  {
    name: 'Searchlight',
    story: 'Reach the coast guard and bring the stranded crew back to the marina.',
    route: [
      [100, 548],
      [185, 780],
      [52, 101],
    ],
    reward: 1200,
    limit: 120,
    ride: 21,
  },
  {
    name: 'Overdrive',
    story: 'Hit the ramp on Sunset Bay and clear the aerial marker.',
    route: [
      [3, -33],
      [3, -102, 7],
      [3, -192],
    ],
    reward: 960,
    limit: 26,
    ride: 11,
  },
  {
    name: 'The final uplink',
    story: 'Help Mira restore the island network. Rise above the control tower.',
    route: [
      [384, -480, 165],
      [0, -768, 212],
      [-672, -1344, 161],
    ],
    reward: 2400,
    limit: 140,
    ride: 18,
  },
]
export function fresh(sandbox = false) {
  return {
    x: 3,
    z: 35,
    y: 3,
    yaw: 0,
    id: 0,
    inside: true,
    hour: 17.13,
    t: 0,
    weather: 0,
    cash: 1500,
    health: 100,
    stamina: 100,
    damage: 0,
    sandbox,
    found: [] as number[],
    owned: [0, 11, 17, 18, 19],
    homes: [] as number[],
    paint: 0,
    shirt: 2,
    skin: 0,
    progress: [] as number[],
    visited: [] as string[],
    job: sandbox ? -1 : 0,
    stage: 0,
    elapsed: 0,
    gps: null as Point | null,
    heat: 0,
  }
}
export type State = ReturnType<typeof fresh>
export function target(s: State) {
  return jobs[s.job]?.route[s.stage] ?? s.gps
}
export const distance = (s: State, p: Point) => Math.hypot(p[0] - s.x, p[1] - s.z)
export function objective(s: State, dt: number, say: (m: string) => void) {
  const j = jobs[s.job],
    p = target(s),
    name = zone(s.x, s.z)
  for (let i = 0; i < caches.length; i++) {
    const c = caches[i]
    if (!s.found.includes(i) && distance(s, c) < 3.8 && Math.abs(s.y - (c[2] ?? 3)) < 3.5) {
      s.found.push(i)
      s.cash += 400
      say('Hidden signal core ' + s.found.length + ' / ' + caches.length + '  +$400')
    }
  }
  if (!s.visited.includes(name) && name !== 'Azure Strait') {
    s.visited.push(name)
    s.cash += 100
    if (s.visited.length > 1) say('Discovered ' + name + '  +$100')
  }
  if (j) {
    s.elapsed += dt
    if (j.limit && s.elapsed > j.limit) {
      say('Time expired • Retry in Missions')
      s.job = -1
      return
    }
  }
  if (
    !p ||
    distance(s, p) > (p[2] && p[2] > 10 ? 37 : 12) ||
    (p[2] && Math.abs(s.y - p[2]) > (p[2] > 10 ? 24 : 2.25))
  )
    return
  if (!j) {
    s.gps = null
    say('Destination reached')
    return
  }
  if (++s.stage === j.route.length) {
    if (!s.progress.includes(s.job)) s.progress.push(s.job)
    s.cash += j.reward
    say(j.name + ' complete  +$' + j.reward + '  •  Missions available')
    s.job = -1
  } else say('Checkpoint ' + s.stage + ' / ' + j.route.length)
}
export function spawnFor(id: number): Point {
  if (id === 18) return [-65, 68]
  if (id >= 19) return [46, 92]
  if (id >= 15 && id < 18) return [4608, 150]
  return [3, 35]
}
export const cost = (id: number) =>
  [
    0, 1800, 1500, 700, 1100, 800, 1400, 950, 2400, 2000, 1600, 0, 600, 400, 800, 6500, 4000, 0, 0, 0,
    4600, 1400, 690,
  ][id]
export const homeList = places.slice(0, 3)
export const caches: Point[] = [
  [-44, 36],
  [6, -757],
  [1728, 372],
  [4637, -880],
  [-3840, -768],
  [-672, -5401],
  [1792, 4896],
  [-3260, 4896],
  [68, 126, -4],
]
export function honors(s: State): [string, string, boolean][] {
  return [
    ['Back online', 'Finish the first relay run', s.progress.includes(0)],
    ['Across the strait', 'Discover six districts', s.visited.length >= 6],
    [
      'Land, sea and sky',
      'Finish the street race, boat race and flight challenge',
      [1, 4, 5].every((n) => s.progress.includes(n)),
    ],
    ['Finders keepers', 'Recover three hidden signal cores', s.found.length >= 3],
    ['City of lights', 'Finish all nine missions', s.progress.length === jobs.length],
  ]
}
