import test from 'node:test'
import assert from 'node:assert/strict'
import { canSaveToPhotos, videoOptions } from './replay.js'
import { canvasSize, coverRect, paintFrame } from './overlay.js'

test('Video dimensions are even and stay within 1280 pixels', () => {
  assert.deepEqual(canvasSize({ width: 1920, height: 1080 }), {
    width: 1280,
    height: 720,
  })
  assert.deepEqual(canvasSize({ width: 375, height: 701 }), {
    width: 376,
    height: 702,
  })
})
test('The mirrored camera is center cropped without distortion', () => {
  assert.deepEqual(coverRect(360, 640, 1280, 720), [
    (360 - (1280 * 640) / 720) / 2,
    0,
    (1280 * 640) / 720,
    640,
  ])
  assert.deepEqual(coverRect(1280, 720, 640, 480), [0, -120, 1280, 960])
})
test('Video codec selection accepts only supported video formats', () => {
  const type = 'video/webm;codecs=vp8'
  assert.deepEqual(videoOptions({ isTypeSupported: (s) => s === type }), {
    mimeType: type,
  })
  assert.deepEqual(videoOptions({ isTypeSupported: () => false }), {})
})
test('Export draws the camera mirrored and the actual target in screen coordinates', (t) => {
  class TestPath {
    addPath() {}
  }
  globalThis.Path2D = TestPath
  globalThis.DOMMatrix = class {
    scale() {
      return this
    }
  }
  t.after(() => {
    delete globalThis.Path2D
    delete globalThis.DOMMatrix
  })
  const calls = []
  const ctx = { canvas: { width: 640, height: 360 } }
  for (const name of [
    'save',
    'fillRect',
    'rect',
    'clip',
    'translate',
    'scale',
    'drawImage',
    'restore',
    'stroke',
    'beginPath',
    'arc',
    'fill',
  ])
    ctx[name] = (...args) => calls.push([name, ...args])
  paintFrame(
    ctx,
    { videoWidth: 640, videoHeight: 360 },
    {
      x: -100,
      y: 30,
      view: {
        width: 1280,
        height: 720,
        size: 64,
        curve: '',
        scaleX: 1,
        scaleY: 1,
      },
    },
  )
  assert.deepEqual(
    calls.filter((c) => c[0] === 'scale'),
    [
      ['scale', -1, 1],
      ['scale', 0.5, 0.5],
    ],
  )
  assert.deepEqual(
    calls.find((c) => c[0] === 'arc').slice(1, 4),
    [-100, 30, 32],
  )
})

test('Save video uses the share menu for supported iPhone and iPad MP4 files', () => {
  const file = new File(['video'], 'take.mp4', { type: 'video/mp4' })
  const phone = {
    userAgent: 'iPhone',
    share() {},
    canShare: ({ files }) => files[0] === file,
  }
  assert.equal(canSaveToPhotos(phone, file), true)
  const mac = {
    ...phone,
    userAgent: 'Macintosh',
    platform: 'MacIntel',
    maxTouchPoints: 0,
  }
  assert.equal(canSaveToPhotos({ ...mac, maxTouchPoints: 5 }, file), true)
  assert.equal(canSaveToPhotos(mac, file), false)
  assert.equal(canSaveToPhotos(phone, { type: 'video/webm' }), false)
  assert.equal(canSaveToPhotos({ ...phone, share: undefined }, file), false)
  assert.equal(
    canSaveToPhotos({ ...phone, canShare: () => false }, file),
    false,
  )
  assert.equal(
    canSaveToPhotos(
      {
        ...phone,
        canShare() {
          throw Error()
        },
      },
      file,
    ),
    false,
  )
})
