import earcut from "earcut"
import type { Point2, Point3 } from "./types"

export function getStiffenerAnchor(outline: readonly Point2[]): Point3 {
  if (outline.length < 3) {
    throw new Error("A finite polygon with at least three points is required")
  }
  const coords: number[] = []
  for (const point of outline) {
    coords.push(point.x, point.y)
  }
  const indices = earcut(coords)
  if (indices.length >= 3) {
    const a = outline[indices[0] ?? 0] ?? outline[0]
    const b = outline[indices[1] ?? 0] ?? outline[0]
    const c = outline[indices[2] ?? 0] ?? outline[0]
    if (a && b && c) {
      return {
        x: (a.x + b.x + c.x) / 3,
        y: (a.y + b.y + c.y) / 3,
        z: 0,
      }
    }
  }
  const first = outline[0]
  return { x: first ? first.x : 0, y: first ? first.y : 0, z: 0 }
}
