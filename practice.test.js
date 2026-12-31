import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  displaySeconds,
  position,
  directions,
  redirect,
  geometry,
  preset,
  paths,
} from './practice.js'

const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' != ' + expected)
const start = () => ({ elapsed: 0, phase: 0 })
const circle = 2 * Math.PI

test('Open on a full clockwise circle at maximum range with no time limit', () => {
  assert.equal(preset.path, 'Full circle')
  assert.equal(preset.direction, 'Clockwise')
  assert.equal(preset.range, 100)
  assert.equal(preset.size, 64)
  assert.equal(preset.duration, null)
  assert.equal(preset.speed, 1)
})
test('1× takes 15 seconds per circle and the timer keeps running', () => {
  for (const speed of [0.5, 1, 2]) {
    const clock = start()
    assert.equal(advance(clock, 15, { ...preset, speed }, circle), false)
    near(clock.phase, speed)
    assert.equal(advance(clock, 3600, preset, circle), false)
    near(clock.phase, speed + 240)
  }
})
test('Upper-left arc reaches the top and returns. A timed session stops precisely.', () => {
  const arc = {
    ...preset,
    path: 'Upper-left quadrant',
    direction: 'Back and forth',
    duration: 15,
  }
  const clock = start()
  for (const expected of [1, 0]) {
    assert.equal(advance(clock, 3.75, arc, Math.PI / 2), false)
    near(position(clock.phase, arc.direction), expected)
  }
  assert.equal(advance(clock, 10, arc, Math.PI / 2), true)
  near(clock.elapsed, 15)
})
test('Held keys move equally at different frame rates and reverse without a jump', () => {
  for (const fps of [30, 60, 144]) {
    const clock = start()
    for (let i = 0; i < fps; i++) advance(clock, 1 / fps, preset, circle, 1)
    near(position(clock.phase, preset.direction), 1 / 15)
    for (let i = 0; i < fps / 2; i++)
      advance(clock, 1 / fps, preset, circle, -1)
    near(position(clock.phase, preset.direction), 1 / 30)
  }
})
test('Arrow direction stays consistent on the return stroke and clamps at the ends', () => {
  const clock = { elapsed: 0, phase: 1.5 }
  const line = { ...preset, path: 'Horizontal', direction: 'Back and forth' }
  advance(clock, 0.5, line, 2, 1)
  assert.ok(position(clock.phase, line.direction) > 0.5)
  for (const sign of [1, -1]) {
    advance(clock, 10, line, 2, sign)
    near(position(clock.phase, line.direction), sign === 1 ? 1 : 0)
  }
})
test('Changing loop direction keeps the current position', () => {
  for (const from of directions('Full circle'))
    for (const to of directions('Full circle'))
      near(position(redirect(1.37, from, to), to), position(1.37, from))
})
test('All paths fit within the field at maximum size and range', () => {
  for (const [width, height, rail] of [
    [1440, 900, 220],
    [375, 400, 0],
    [960, 680, 190],
  ]) {
    for (const path of Object.keys(paths)) {
      const { x, y } = geometry(
        width,
        height,
        { ...preset, path, size: 64 },
        rail,
      )
      if (path.includes('quadrant') || path === 'Full circle')
        assert.equal(x, y)
      if (path === 'Horizontal' || path.startsWith('Diagonal'))
        near(x, width / 2 - 36)
      if (path === 'Vertical' || path.startsWith('Diagonal'))
        near(y, height / 2 - 36)
      assert.ok(x <= width / 2 - 36)
      assert.ok((path === 'Figure eight' ? y / 1.8 : y) <= height / 2 - 36)
    }
  }
  near(geometry(1440, 900, preset, 220).x, 414)
})

test('Constant speed covers equal distances and Variable speed eases at reversals', () => {
  assert.equal(preset.motion, 'Constant speed')
  for (const direction of ['Clockwise', 'Back and forth']) {
    near(position(0.25, direction), 0.25)
    near(position(0.5, direction), 0.5)
    near(position(0.75, direction), 0.75)
    assert.ok(position(0.25, direction, 'Variable speed') < 0.25)
    near(position(0.5, direction, 'Variable speed'), 0.5)
    assert.ok(position(0.75, direction, 'Variable speed') > 0.75)
  }
})
test('Switching pace preserves location and travel direction', () => {
  for (const dir of directions('Full circle')) {
    const next = redirect(1.3, dir, dir, 'Constant speed', 'Variable speed')
    near(position(next, dir, 'Variable speed'), position(1.3, dir))
    if (dir === 'Back and forth') assert.ok(next > 1)
    const restored = redirect(
      next,
      dir,
      dir,
      'Variable speed',
      'Constant speed',
    )
    near(position(restored, dir), position(1.3, dir))
  }
})

test('Changing the timer mid-take preserves elapsed time and movement', () => {
  const clock = start()
  advance(clock, 32, preset, circle)
  const timed = { ...preset, duration: 5 }
  clock.timerStart = clock.elapsed
  assert.equal(displaySeconds(clock, timed.duration), 5)
  assert.equal(advance(clock, 2, timed, circle), false)
  assert.equal(displaySeconds(clock, timed.duration), 3)
  assert.equal(displaySeconds(clock, null), 34)
  near(clock.phase, 34 / 15)
  assert.equal(advance(clock, 6, timed, circle), true)
  assert.equal(displaySeconds(clock, timed.duration), 0)
  near(clock.elapsed, 37)
})

test('Switching from a loop to a line keeps progress and the session timer', () => {
  const clock = start()
  const loop = { ...preset, direction: 'Counterclockwise', duration: 30 }
  advance(clock, 18, loop, circle)
  const line = {
    ...loop,
    path: 'Horizontal',
    direction: directions('Horizontal')[0],
  }
  const fraction = position(clock.phase, loop.direction)
  clock.phase = redirect(clock.phase, loop.direction, line.direction)
  near(position(clock.phase, line.direction), fraction)
  assert.equal(advance(clock, 1, line, 2), false)
  assert.equal(displaySeconds(clock, line.duration), 11)
  assert.notEqual(position(clock.phase, line.direction), fraction)
})

test('Every motion and direction preserves progress across a live path change', () => {
  for (const motion of ['Constant speed', 'Variable speed']) {
    for (const from of directions('Full circle')) {
      for (const to of directions('Full circle')) {
        for (const phase of [-0.4, 0, 0.1, 0.7, 1.4, 12.25]) {
          const before = position(phase, from, motion)
          const after = redirect(phase, from, to, motion, motion)
          near(position(after, to, motion), before)
        }
      }
    }
  }
})

test('A replacement timer counts from the edit and stops at the exact limit', () => {
  const clock = start()
  advance(clock, 90, preset, circle)
  clock.timerStart = clock.elapsed
  const timed = { ...preset, duration: 15 }
  advance(clock, 8.25, timed, circle)
  assert.equal(displaySeconds(clock, 15), 7)
  clock.timerStart = clock.elapsed
  const shorter = { ...timed, duration: 5 }
  assert.equal(displaySeconds(clock, 5), 5)
  assert.equal(advance(clock, 20, shorter, circle), true)
  near(clock.elapsed, 103.25)
  near(clock.phase, 103.25 / 15)
  assert.equal(displaySeconds(clock, null), 103)
})
