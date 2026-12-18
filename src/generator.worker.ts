import { ground, coast, hash, road, tile, district, city, grid } from './atlas'
onmessage = ({ data: [i, j] }) => {
  const X = i * tile,
    Z = j * tile,
    positions = [],
    colors = [],
    indices = [],
    trees = [],
    roads = []
  for (let u = 0; u <= 24; u++)
    for (let v = 0; v <= 24; v++) {
      const x = X + u * 8,
        z = Z + v * 8,
        y = ground(x, z),
        c = coast(x, z),
        t = hash(x, z) * 0.045
      positions.push(x, y, z)
      colors.push(
        ...(c < 0
          ? [0.04, 0.3, 0.32]
          : c < 36
            ? [0.84 + t, 0.62 + t, 0.36 + t]
            : city(x, z)
              ? [0.16 + t, 0.2 + t, 0.21 + t]
              : [0.06 + t, 0.23 + t, 0.1 + t]),
      )
      const p = u * 25 + v
      if (u * v) indices.push(p - 26, p - 25, p, p - 26, p, p - 1)
      if (u * v && y > 2.9 && !road(x, z) && !city(x, z) && hash(z, x) > 0.896)
        trees.push([x, y, z, hash(x + 2, z)])
    }
  for (let k = 0; k < 2; k++)
    for (let l = 0; l < 2; l++)
      for (const axis of [0, 1]) {
        const x = X + k * 96,
          z = Z + l * 96
        for (let m = 0; m < 6; m++) {
          const rx = x + (axis ? m * 16 + 8 : 0),
            rz = z + (axis ? 0 : m * 16 + 8)
          if (road(rx, rz)) roads.push([rx, rz, axis])
        }
      }
  postMessage({ i, j, positions, colors, indices, trees, roads, buildings: district(i, j) })
}
