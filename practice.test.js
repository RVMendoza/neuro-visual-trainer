import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  position,
  directions,
  upperLeft as preset,
  paths,
} from './practice.js'

test('Upper-left preset reaches the top at three seconds and returns at six', () => {
  assert.equal(paths[preset.path], 'M-1 0 A1 1 0 0 1 0 -1')
  const clock = { elapsed: 0, phase: 0 }
  for (const expected of [1, 0]) {
    assert.equal(advance(clock, 3, preset, Math.PI / 2), false)
    assert.equal(position(clock.phase, preset.direction), expected)
  }
  assert.equal(advance(clock, 10, preset, Math.PI / 2), true)
  assert.equal(clock.elapsed, 15)
})
test('loop directions reverse and wrap', () => {
  for (const name of ['Full circle', 'Figure eight']) {
    assert.deepEqual(
      directions(name)
        .slice(0, 2)
        .map((d) => position(1.25, d)),
      [0.25, 0.75],
    )
  }
})
test('manual time advances without moving the target', () => {
  const clock = { elapsed: 0, phase: 0.2 }
  advance(clock, 1, { ...preset, mode: 'Manual' }, 1)
  assert.deepEqual(clock, { elapsed: 1, phase: 0.2 })
})
