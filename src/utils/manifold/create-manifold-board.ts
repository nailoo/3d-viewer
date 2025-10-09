import type { ManifoldToplevel } from "manifold-3d/manifold.d.ts"
import type { PcbBoard } from "circuit-json"

const arePointsClockwise = (points: Array<[number, number]>): boolean => {
  let area = 0
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length
    if (points[i] && points[j]) {
      area += points[i]![0] * points[j]![1]
      area -= points[j]![0] * points[i]![1]
    }
  }
  const signedArea = area / 2
  return signedArea <= 0
}

const BOARD_CLIP_EXTRA_THICKNESS = 1

export interface ManifoldBoardResult {
  boardOp: any
  clipVolume: any | null
}

export function createManifoldBoard(
  Manifold: ManifoldToplevel["Manifold"],
  CrossSection: ManifoldToplevel["CrossSection"],
  boardData: PcbBoard,
  pcbThickness: number,
  manifoldInstancesForCleanup: any[],
): ManifoldBoardResult {
  let boardOp: any
  let clipVolume: any | null = null

  if (boardData.outline && boardData.outline.length >= 3) {
    let outlineVec2: Array<[number, number]> = boardData.outline.map((p) => [
      p.x,
      p.y,
    ])

    if (arePointsClockwise(outlineVec2)) {
      outlineVec2 = outlineVec2.reverse()
    }

    const crossSection = CrossSection.ofPolygons([outlineVec2])
    manifoldInstancesForCleanup.push(crossSection)

    boardOp = Manifold.extrude(
      crossSection,
      pcbThickness,
      undefined, // nDivisions
      undefined, // twistDegrees
      undefined, // scaleTop
      true, // center (for Z-axis)
    )
    manifoldInstancesForCleanup.push(boardOp)

    const clipThickness = pcbThickness + 2 * BOARD_CLIP_EXTRA_THICKNESS
    clipVolume = Manifold.extrude(
      crossSection,
      clipThickness,
      0,
      0,
      undefined,
      true,
    )
    manifoldInstancesForCleanup.push(clipVolume)
  } else {
    if (boardData.outline && boardData.outline.length > 0) {
      // Has outline but < 3 points
      console.warn(
        "Board outline has fewer than 3 points, falling back to rectangular board.",
      )
    }
    // Fallback to cuboid if no outline or invalid outline
    boardOp = Manifold.cube(
      [boardData.width, boardData.height, pcbThickness],
      true, // center (for all axes)
    )
    manifoldInstancesForCleanup.push(boardOp)
    boardOp = boardOp.translate([boardData.center.x, boardData.center.y, 0])
    manifoldInstancesForCleanup.push(boardOp) // Also track the translated op

    const clipThickness = pcbThickness + 2 * BOARD_CLIP_EXTRA_THICKNESS
    clipVolume = Manifold.cube(
      [boardData.width, boardData.height, clipThickness],
      true,
    )
    manifoldInstancesForCleanup.push(clipVolume)
    clipVolume = clipVolume.translate([boardData.center.x, boardData.center.y, 0])
    manifoldInstancesForCleanup.push(clipVolume)
  }

  return { boardOp, clipVolume }
}
