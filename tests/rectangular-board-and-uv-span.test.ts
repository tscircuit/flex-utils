import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import {
  createPcbFold,
  foldSurfaceMesh,
  getCadFoldContext,
  transformCircuitJsonCadComponents,
  type CadComponentWithFoldState,
  type PcbBendRecord,
  type SurfaceMesh,
} from "../lib"

test("rectangular pcb_board without explicit outline resolves opposite-direction bends in Circuit JSON CAD folding", () => {
  const center = { x: 10, y: -5 }
  const rightBend: PcbBendRecord = {
    type: "pcb_bend",
    pcb_bend_id: "right_bend",
    pcb_board_id: "board",
    start: { x: 10, y: -4 },
    end: { x: 10, y: 4 },
    bend_angle: 90,
    bend_radius: 1,
    bend_side: "right",
  }
  const leftBend: PcbBendRecord = {
    type: "pcb_bend",
    pcb_bend_id: "left_bend",
    pcb_board_id: "board",
    start: { x: -10, y: -4 },
    end: { x: -10, y: 4 },
    bend_angle: 90,
    bend_radius: 1,
    bend_side: "left",
  }
  const json = [
    {
      type: "pcb_board",
      pcb_board_id: "board",
      center,
      width: 40,
      height: 8,
      thickness: 0.12,
    },
    leftBend,
    rightBend,
    ...[-15, 0, 15].flatMap((localX, i) => [
      {
        type: "pcb_component",
        pcb_component_id: `pcb_${i}`,
        center: { x: center.x + localX, y: center.y },
        layer: "top",
      },
      {
        type: "cad_component",
        cad_component_id: `cad_${i}`,
        pcb_component_id: `pcb_${i}`,
        source_component_id: `src_${i}`,
        position: { x: center.x + localX, y: center.y, z: 0.06 },
        rotation: { x: 0, y: 0, z: 0 },
      },
    ]),
  ] as AnyCircuitElement[]

  const folded = transformCircuitJsonCadComponents(json, { foldPcbs: true })
  const foldedCads = folded.filter(
    (e): e is CadComponentWithFoldState => e.type === "cad_component",
  )

  expect(foldedCads[0]!.position.x).toBeCloseTo(
    center.x - 11 + Math.PI / 4 + 0.06,
    7,
  )
  expect(foldedCads[0]!.position.z).toBeCloseTo(6 - Math.PI / 4, 7)

  expect(foldedCads[1]!.position).toEqual({
    x: center.x,
    y: center.y,
    z: 0.06,
  })

  expect(foldedCads[2]!.position.x).toBeCloseTo(
    center.x + 11 - Math.PI / 4 - 0.06,
    7,
  )
  expect(foldedCads[2]!.position.z).toBeCloseTo(6 - Math.PI / 4, 7)

  const restored = transformCircuitJsonCadComponents(folded, {
    foldPcbs: false,
  }).filter((e): e is CadComponentWithFoldState => e.type === "cad_component")
  const originalCads = json.filter(
    (e): e is CadComponentWithFoldState => e.type === "cad_component",
  )
  for (let i = 0; i < originalCads.length; i++) {
    expect(restored[i]!.position.x).toBeCloseTo(originalCads[i]!.position.x, 7)
    expect(restored[i]!.position.y).toBeCloseTo(originalCads[i]!.position.y, 7)
    expect(restored[i]!.position.z).toBeCloseTo(originalCads[i]!.position.z, 7)
  }
})

test("explicit empty pcb_board.outline still fails instead of falling back to width/height", () => {
  const json = [
    {
      type: "pcb_board",
      pcb_board_id: "board",
      center: { x: 0, y: 0 },
      width: 40,
      height: 8,
      outline: [],
      thickness: 0.12,
    },
    {
      type: "pcb_component",
      pcb_component_id: "pcb_0",
      center: { x: 0, y: 0 },
      layer: "top",
    },
    {
      type: "cad_component",
      cad_component_id: "cad_0",
      pcb_component_id: "pcb_0",
      source_component_id: "src_0",
      position: { x: 0, y: 0, z: 0.06 },
      rotation: { x: 0, y: 0, z: 0 },
    },
  ] as AnyCircuitElement[]
  const cad = json[2] as CadComponentWithFoldState
  expect(() => getCadFoldContext(cad, json)).toThrow("finite board outline")
})

test("foldSurfaceMesh avoids NaN UVs when bounding box has zero X or Y span", () => {
  const bend: PcbBendRecord = {
    type: "pcb_bend",
    pcb_bend_id: "b",
    pcb_board_id: "board",
    start: { x: 0, y: -10 },
    end: { x: 0, y: 10 },
    bend_angle: 90,
    bend_radius: 2,
    bend_side: "right",
  }
  const verticalWall: SurfaceMesh = {
    triangles: [
      {
        vertices: [
          { x: 5, y: -2, z: 0 },
          { x: 5, y: 2, z: 0 },
          { x: 5, y: 2, z: 1 },
        ],
        normal: { x: 1, y: 0, z: 0 },
        pcbFace: "side",
      },
    ],
    boundingBox: {
      min: { x: 5, y: -2, z: 0 },
      max: { x: 5, y: 2, z: 1 },
    },
  }
  const folded = foldSurfaceMesh(verticalWall, createPcbFold([bend], 0.15))
  expect(folded.triangles.length).toBeGreaterThan(0)
  for (const triangle of folded.triangles) {
    for (const uv of triangle.uvs!) {
      expect(Number.isFinite(uv.u)).toBe(true)
      expect(Number.isFinite(uv.v)).toBe(true)
    }
  }
})
