export function videoOptions(recorder) {
  const mimeType = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp8',
    'video/webm',
  ].find((type) => recorder.isTypeSupported?.(type))
  return mimeType ? { mimeType } : {}
}
