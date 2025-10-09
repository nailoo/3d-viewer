import type { ManifoldToplevel } from "manifold-3d/manifold.d.ts"
import type { AnyCircuitElement, PcbVia } from "circuit-json"
import { su } from "@tscircuit/circuit-json-util"
import * as THREE from "three"
import { createPlatedHoleDrill } from "../hole-geoms"
import { createViaCopper } from "../via-geoms"
import {
  colors as defaultColors,
  MANIFOLD_Z_OFFSET,
  SMOOTH_CIRCLE_SEGMENTS,
} from "../../geoms/constants"

const COPPER_COLOR = new THREE.Color(...defaultColors.copper)

export interface ProcessViasResult {
  viaBoardDrills: any[]
  viaCopperOps: Array<{
    key: string
    op: any
    color: THREE.Color
  }>
}

export function processViasForManifold(
  Manifold: ManifoldToplevel["Manifold"],
  circuitJson: AnyCircuitElement[],
  pcbThickness: number,
  manifoldInstancesForCleanup: any[],
): ProcessViasResult {
  const viaBoardDrills: any[] = []
  const pcbVias = su(circuitJson).pcb_via.list() as PcbVia[]
  const viaCopperOps: ProcessViasResult["viaCopperOps"] = []

  pcbVias.forEach((via: PcbVia, index: number) => {
    // Board cut for vias
    if (typeof via.outer_diameter === "number") {
      const translatedDrill = createPlatedHoleDrill({
        Manifold,
        x: via.x,
        y: via.y,
        outerDiameter: via.outer_diameter,
        thickness: pcbThickness,
        zOffset: MANIFOLD_Z_OFFSET,
        segments: SMOOTH_CIRCLE_SEGMENTS,
      })
      manifoldInstancesForCleanup.push(translatedDrill)
      viaBoardDrills.push(translatedDrill)
    }

    // Copper part of vias
    if (
      typeof via.outer_diameter === "number" &&
      typeof via.hole_diameter === "number"
    ) {
      const translatedViaCopper = createViaCopper({
        Manifold,
        x: via.x,
        y: via.y,
        outerDiameter: via.outer_diameter,
        holeDiameter: via.hole_diameter,
        thickness: pcbThickness,
        zOffset: MANIFOLD_Z_OFFSET,
        segments: SMOOTH_CIRCLE_SEGMENTS,
      })
      manifoldInstancesForCleanup.push(translatedViaCopper)
      viaCopperOps.push({
        key: `via-${via.pcb_via_id || index}`,
        op: translatedViaCopper,
        color: COPPER_COLOR,
      })
    }
  })

  return { viaBoardDrills, viaCopperOps }
}
