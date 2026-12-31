export function videoOptions(recorder) {
  const mimeType = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp8',
    'video/webm',
  ].find((type) => recorder.isTypeSupported?.(type))
  return mimeType ? { mimeType } : {}
}

// iPadOS can report a desktop Mac when it requests desktop websites.
export function canSaveToPhotos(device, file) {
  const appleMobile =
    /iPhone|iPad|iPod/.test(device.userAgent) ||
    (device.platform === 'MacIntel' && device.maxTouchPoints > 1)
  if (!appleMobile || file.type !== 'video/mp4' || !device.share) return false
  try {
    return device.canShare?.({ files: [file] }) === true
  } catch {
    return false
  }
}
