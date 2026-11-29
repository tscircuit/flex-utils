import { expect, test } from "bun:test"
import type { PcbStiffener } from "circuit-json"
import {
  createPcbFold,
  createStiffenerMesh,
  tryFoldStiffenerMesh,
} from "../lib"

test("concave U-frame stiffener around a folded flex tongue stays anchored to its own interior", () => {
  const boardOutline = [
    { x: -20, y: 0 },
    { x: 20, y: 0 },
    { x: 20, y: 30 },
    { x: 6, y: 30 },
    { x: 6, y: 10 },
    { x: 4, y: 10 },
    { x: 4, y: 30 },
    { x: -4, y: 30 },
    { x: -4, y: 10 },
    { x: -6, y: 10 },
    { x: -6, y: 30 },
    { x: -20, y: 30 },
  ]
  const fold = createPcbFold(
    [
      {
        type: "pcb_bend",
        pcb_bend_id: "tongue_bend",
        pcb_board_id: "board_0",
        start: { x: -4, y: 15 },
        end: { x: 4, y: 15 },
        bend_angle: 90,
        bend_radius: 1.5,
        bend_side: "left",
      },
    ],
    0.12,
    { outline: boardOutline },
  )

  const uFrameStiffener: PcbStiffener = {
    type: "pcb_stiffener",
    pcb_stiffener_id: "stiffener_u_frame",
    pcb_board_id: "board_0",
    layer: "bottom",
    material: "fr4",
    thickness: 0.8,
    shape: "polygon",
    outline: [
      { x: -18, y: 5 },
      { x: 18, y: 5 },
      { x: 18, y: 29 },
      { x: 8, y: 29 },
      { x: 8, y: 8 },
      { x: -8, y: 8 },
      { x: -8, y: 29 },
      { x: -18, y: 29 },
    ],
  }

  const flatMesh = createStiffenerMesh({
    stiffener: uFrameStiffener,
    boardThickness: 0.12,
  })
  const foldedMesh = createStiffenerMesh({
    stiffener: uFrameStiffener,
    boardThickness: 0.12,
    fold,
  })
  const tryFolded = tryFoldStiffenerMesh(flatMesh, uFrameStiffener, fold)

  expect(foldedMesh.boundingBox.max.z).toBeCloseTo(-0.06, 6)
  expect(foldedMesh.boundingBox.min.z).toBeCloseTo(-0.86, 6)
  expect(tryFolded.ok).toBe(true)
  if (tryFolded.ok) {
    expect(tryFolded.value.boundingBox.max.z).toBeCloseTo(-0.06, 6)
  }
})
