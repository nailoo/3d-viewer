import * as THREE from "three"
import type { PcbBoard } from "circuit-json"
import type { ManifoldTextures } from "../../hooks/useManifoldBoardBuilder"
import { SMOOTH_CIRCLE_SEGMENTS } from "../../geoms/constants"

type OutlinePoint = { x: number; y: number; bulge?: number | null }

const segmentToPoints = (
  p1: [number, number],
  p2: [number, number],
  bulge: number,
  arcSegments: number,
): [number, number][] => {
  if (!bulge || Math.abs(bulge) < 1e-9) {
    return []
  }

  const theta = 4 * Math.atan(bulge)
  const dx = p2[0] - p1[0]
  const dy = p2[1] - p1[1]
  const dist = Math.sqrt(dx * dx + dy * dy)

  if (dist < 1e-9) return []

  const radius = Math.abs(dist / (2 * Math.sin(theta / 2)))
  const m = Math.sqrt(Math.max(0, radius * radius - (dist / 2) * (dist / 2)))

  const midPoint: [number, number] = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2]
  const ux = dx / dist
  const uy = dy / dist
  const nx = -uy
  const ny = ux

  const centerX = midPoint[0] + nx * m * Math.sign(bulge)
  const centerY = midPoint[1] + ny * m * Math.sign(bulge)

  const startAngle = Math.atan2(p1[1] - centerY, p1[0] - centerX)

  const points: [number, number][] = []
  const numSteps = Math.max(2, Math.ceil((Math.abs(theta) / (Math.PI * 2)) * arcSegments))
  const angleStep = theta / numSteps

  for (let i = 1; i < numSteps; i++) {
    const angle = startAngle + angleStep * i
    points.push([
      centerX + radius * Math.cos(angle),
      centerY + radius * Math.sin(angle),
    ])
  }

  return points
}

const outlineToPoints = (
  outline: OutlinePoint[],
  arcSegments: number,
): [number, number][] => {
  const points: [number, number][] = []
  for (let i = 0; i < outline.length; i++) {
    const current = outline[i]!
    const next = outline[(i + 1) % outline.length]!
    points.push([current.x, current.y])
    if (current.bulge) {
      points.push(...segmentToPoints([current.x, current.y], [next.x, next.y], current.bulge, arcSegments))
    }
  }
  return points
}

const createBoardSurfaceGeometry = (boardData: PcbBoard): THREE.BufferGeometry => {
  const centerX = boardData.center?.x ?? 0
  const centerY = boardData.center?.y ?? 0
  const outline = boardData.outline as OutlinePoint[] | undefined

  if (outline && outline.length >= 3) {
    const outlinePoints = outlineToPoints(outline, SMOOTH_CIRCLE_SEGMENTS)
    if (outlinePoints.length >= 3) {
      const shape = new THREE.Shape()
      const [firstX, firstY] = outlinePoints[0]!
      shape.moveTo(firstX - centerX, firstY - centerY)
      for (let i = 1; i < outlinePoints.length; i++) {
        const [x, y] = outlinePoints[i]!
        shape.lineTo(x - centerX, y - centerY)
      }
      shape.closePath()

      const cutouts = (boardData as any).cutouts as
        | Array<{ outline?: OutlinePoint[] }>
        | undefined
      if (Array.isArray(cutouts)) {
        for (const cutout of cutouts) {
          const cutoutOutline = cutout.outline
          if (!cutoutOutline || cutoutOutline.length < 3) continue
          const cutoutPoints = outlineToPoints(
            cutoutOutline,
            SMOOTH_CIRCLE_SEGMENTS,
          )
          if (cutoutPoints.length < 3) continue
          const hole = new THREE.Path()
          const [holeFirstX, holeFirstY] = cutoutPoints[0]!
          hole.moveTo(holeFirstX - centerX, holeFirstY - centerY)
          for (let i = 1; i < cutoutPoints.length; i++) {
            const [x, y] = cutoutPoints[i]!
            hole.lineTo(x - centerX, y - centerY)
          }
          hole.closePath()
          shape.holes.push(hole)
        }
      }

      return new THREE.ShapeGeometry(shape)
    }
  }

  return new THREE.PlaneGeometry(boardData.width, boardData.height)
}

export function createTextureMeshes(
  textures: ManifoldTextures | null,
  boardData: PcbBoard | null,
  pcbThickness: number | null,
): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  if (!textures || !boardData || pcbThickness === null) return meshes

  const surfaceGeometryFactory = () => createBoardSurfaceGeometry(boardData)

  const createTexturePlane = (
    texture: THREE.CanvasTexture | null | undefined,
    yOffset: number,
    isBottomLayer: boolean,
    keySuffix: string,
  ) => {
    if (!texture) return null
    const planeGeom = surfaceGeometryFactory()
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false, // Important for layers to avoid z-fighting issues with board itself
    })
    const mesh = new THREE.Mesh(planeGeom, material)
    mesh.position.set(
      boardData.center?.x ?? 0,
      boardData.center?.y ?? 0,
      yOffset,
    )
    if (isBottomLayer) {
      mesh.rotation.set(Math.PI, 0, 0) // Flip for bottom layer
    }
    mesh.name = `${isBottomLayer ? "bottom" : "top"}-${keySuffix}-texture-plane`
    return mesh
  }

  const topTraceMesh = createTexturePlane(
    textures.topTrace,
    pcbThickness / 2 + 0.015, // Offset similar to CadViewerManifold
    false,
    "trace",
  )
  if (topTraceMesh) meshes.push(topTraceMesh)

  const topSilkscreenMesh = createTexturePlane(
    textures.topSilkscreen,
    pcbThickness / 2 + 0.017, // Slightly above trace
    false,
    "silkscreen",
  )
  if (topSilkscreenMesh) meshes.push(topSilkscreenMesh)

  const bottomTraceMesh = createTexturePlane(
    textures.bottomTrace,
    -pcbThickness / 2 - 0.015,
    true,
    "trace",
  )
  if (bottomTraceMesh) meshes.push(bottomTraceMesh)

  const bottomSilkscreenMesh = createTexturePlane(
    textures.bottomSilkscreen,
    -pcbThickness / 2 - 0.017,
    true,
    "silkscreen",
  )
  if (bottomSilkscreenMesh) meshes.push(bottomSilkscreenMesh)

  return meshes
}
