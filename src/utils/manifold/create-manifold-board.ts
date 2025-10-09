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

export function createManifoldBoard(
  Manifold: ManifoldToplevel["Manifold"],
  CrossSection: ManifoldToplevel["CrossSection"],
  boardData: PcbBoard,
  pcbThickness: number,
  manifoldInstancesForCleanup: any[],
): { boardOp: any; boardCrossSection: any } {
  let boardOp: any
  let boardCrossSection: any

  if (boardData.outline && boardData.outline.length >= 3) {
    let outlineVec2: Array<[number, number]> = boardData.outline.map((p) => [
      p.x,
      p.y,
    ])

    if (arePointsClockwise(outlineVec2)) {
      outlineVec2 = outlineVec2.reverse()
    }

    boardCrossSection = CrossSection.ofPolygons([outlineVec2])
    manifoldInstancesForCleanup.push(boardCrossSection)

    boardOp = Manifold.extrude(
      boardCrossSection,
      pcbThickness,
      undefined, // nDivisions
      undefined, // twistDegrees
      undefined, // scaleTop
      true, // center (for Z-axis)
    )
    manifoldInstancesForCleanup.push(boardOp)
  } else {
    if (boardData.outline && boardData.outline.length > 0) {
      // Has outline but < 3 points
      console.warn(
        "Board outline has fewer than 3 points, falling back to rectangular board.",
      )
    }

    const width = boardData.width ?? 0
    const height = boardData.height ?? 0
    const centerX = boardData.center?.x ?? 0
    const centerY = boardData.center?.y ?? 0
    const halfWidth = width / 2
    const halfHeight = height / 2

    const rectangleOutline: Array<[number, number]> = [
      [centerX - halfWidth, centerY - halfHeight],
      [centerX + halfWidth, centerY - halfHeight],
      [centerX + halfWidth, centerY + halfHeight],
      [centerX - halfWidth, centerY + halfHeight],
    ]

    boardCrossSection = CrossSection.ofPolygons([rectangleOutline])
    manifoldInstancesForCleanup.push(boardCrossSection)

    boardOp = Manifold.extrude(
      boardCrossSection,
      pcbThickness,
      undefined, // nDivisions
      undefined, // twistDegrees
      undefined, // scaleTop
      true, // center extrusion
    )
    manifoldInstancesForCleanup.push(boardOp)
  }

  return { boardOp, boardCrossSection }
}
