import type { PcbBoard } from "circuit-json"

type BoardLike = Pick<
  PcbBoard,
  "width" | "height" | "center" | "outline"
>

const hasValidOutline = (boardData: BoardLike): boolean => {
  return Array.isArray(boardData.outline) && boardData.outline.length >= 3
}

const getOutlinePoints = (
  boardData: BoardLike,
): Array<{ x: number; y: number }> | null => {
  if (hasValidOutline(boardData)) {
    return boardData.outline as Array<{ x: number; y: number }>
  }

  const width = boardData.width ?? 0
  const height = boardData.height ?? 0
  if (width <= 0 || height <= 0) return null

  const centerX = boardData.center?.x ?? 0
  const centerY = boardData.center?.y ?? 0
  const halfWidth = width / 2
  const halfHeight = height / 2

  return [
    { x: centerX - halfWidth, y: centerY - halfHeight },
    { x: centerX + halfWidth, y: centerY - halfHeight },
    { x: centerX + halfWidth, y: centerY + halfHeight },
    { x: centerX - halfWidth, y: centerY + halfHeight },
  ]
}

export const applyBoardClipPath = (
  ctx: CanvasRenderingContext2D,
  boardData: BoardLike,
  resolution: number,
): (() => void) | null => {
  const outlinePoints = getOutlinePoints(boardData)
  if (!outlinePoints || outlinePoints.length < 3) {
    return null
  }

  const width = boardData.width ?? 0
  const height = boardData.height ?? 0
  const centerX = boardData.center?.x ?? 0
  const centerY = boardData.center?.y ?? 0

  ctx.save()
  ctx.beginPath()
  outlinePoints.forEach((point, index) => {
    const canvasX = (point.x - centerX + width / 2) * resolution
    const canvasY = (-(point.y - centerY) + height / 2) * resolution
    if (index === 0) {
      ctx.moveTo(canvasX, canvasY)
    } else {
      ctx.lineTo(canvasX, canvasY)
    }
  })
  ctx.closePath()
  ctx.clip()

  return () => {
    ctx.restore()
  }
}
