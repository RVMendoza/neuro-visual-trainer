// Match object-fit: cover in the preview. Only the camera is mirrored.
export function coverRect(width, height, videoWidth, videoHeight) {
  const ratio = Math.max(width / videoWidth, height / videoHeight)
  const w = videoWidth * ratio,
    h = videoHeight * ratio
  return [(width - w) / 2, (height - h) / 2, w, h]
}

export function canvasSize(view) {
  const scale = Math.min(1, 1280 / Math.max(view.width, view.height))
  const even = (n) => Math.max(2, Math.round((n * scale) / 2) * 2)
  return { width: even(view.width), height: even(view.height) }
}

export function paintFrame(ctx, video, frame) {
  const { width, height } = ctx.canvas
  const { view, x, y } = frame
  const scale = Math.min(width / view.width, height / view.height)
  const fittedWidth = view.width * scale,
    fittedHeight = view.height * scale
  ctx.fillStyle = '#141719'
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.translate((width + fittedWidth) / 2, (height - fittedHeight) / 2)
  ctx.scale(-1, 1)
  ctx.beginPath()
  ctx.rect(0, 0, fittedWidth, fittedHeight)
  ctx.clip()
  ctx.drawImage(
    video,
    ...coverRect(
      fittedWidth,
      fittedHeight,
      video.videoWidth,
      video.videoHeight,
    ),
  )
  ctx.restore()

  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(scale, scale)
  const route = new Path2D()
  route.addPath(
    new Path2D(view.curve),
    new DOMMatrix().scale(view.scaleX, view.scaleY),
  )
  const unit = Math.max(1, height / 540) / scale
  ctx.lineWidth = 4 * unit
  ctx.strokeStyle = 'rgba(0,0,0,.65)'
  ctx.stroke(route)
  ctx.lineWidth = 2 * unit
  ctx.strokeStyle = 'rgba(255,255,255,.94)'
  ctx.stroke(route)
  ctx.beginPath()
  ctx.arc(x, y, view.size / 2, 0, 2 * Math.PI)
  ctx.fillStyle = '#ffda58'
  ctx.fill()
  ctx.strokeStyle = '#141719'
  ctx.lineWidth = Math.min(2 * unit, view.size / 4)
  ctx.stroke()
  ctx.restore()
}
