import * as T from 'three'
import { inspect } from './inspect.mjs'
const V = (...a) => new T.Vector3(...a)
export const car = await inspect('arjun')
for (const m of car) {
  m.geometry.applyMatrix4(m.matrixWorld)
  if (m.matrixWorld.determinant() < 0) {
    const a = m.geometry.index.array
    for (let i = 0; i < a.length; i += 3) {
      const t = a[i]
      a[i] = a[i + 1]
      a[i + 1] = t
    }
  }
}
export function components(g) {
  const ind = g.index.array,
    p = g.attributes.position.array
  const ix = new Map(),
    parents = []
  function find(i) {
    while (parents[i] !== i) i = parents[i] = parents[parents[i]]
    return i
  }
  for (let j = 0; j < p.length; j += 3) {
    const name =
      Math.round(p[j] * 1e5) + ' ' + Math.round(p[j + 1] * 1e5) + ' ' + Math.round(p[j + 2] * 1e5)
    if (!ix.has(name)) ix.set(name, j / 3)
    parents.push(ix.get(name))
  }
  for (let j = 0; j < ind.length; j += 3) {
    const a = find(ind[j])
    parents[find(ind[j + 1])] = a
    parents[find(ind[j + 2])] = a
  }
  const map = new Map()
  for (const i of ind) {
    const k = find(i)
    if (!map.has(k)) map.set(k, { indices: [], box: new T.Box3() })
    const m = map.get(k)
    m.indices.push(i)
    m.box.expandByPoint(V().fromArray(p, 3 * i))
  }
  return [...map.values()].sort((a, b) => b.indices.length - a.indices.length)
}
