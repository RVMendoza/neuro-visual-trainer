export const preset = {
  path: 'Full circle',
  direction: 'Clockwise',
  motion: 'Constant speed',
  speed: 1,
  range: 100,
  size: 64,
  duration: null,
}

export function figureEight(x, y) {
  const a = (4 * x) / 3
  const b = 1.9245 * y
  return `M0 0 C${a} ${-b} ${a} ${b} 0 0 C${-a} ${-b} ${-a} ${b} 0 0`
}

export const paths = {
  'Full circle': 'M0 -1 A1 1 0 1 1 0 1 A1 1 0 1 1 0 -1',
  'Figure eight': figureEight(1, 1),
  Horizontal: 'M-1 0 L1 0',
  Vertical: 'M0 1 L0 -1',
  'Diagonal up': 'M-1 1 L1 -1',
  'Diagonal down': 'M-1 -1 L1 1',
  'Upper-left quadrant': 'M-1 0 A1 1 0 0 1 0 -1',
  'Upper-right quadrant': 'M0 -1 A1 1 0 0 1 1 0',
  'Lower-left quadrant': 'M0 1 A1 1 0 0 1 -1 0',
  'Lower-right quadrant': 'M1 0 A1 1 0 0 1 0 1',
}

export function directions(path) {
  return ['Full circle', 'Figure eight'].includes(path)
    ? ['Clockwise', 'Counterclockwise', 'Back and forth']
    : ['Back and forth']
}

function loopEase(point) {
  const turn = 2 * Math.PI
  return point - (0.5 * Math.sin(turn * point)) / turn
}

export function position(phase, direction, motion = preset.motion) {
  if (direction === 'Back and forth') {
    const point = 1 - Math.abs((((phase % 2) + 2) % 2) - 1)
    return motion === 'Variable speed'
      ? (1 - Math.cos(Math.PI * point)) / 2
      : point
  }
  const point = (((direction === 'Clockwise' ? phase : -phase) % 1) + 1) % 1
  return motion === 'Variable speed' ? loopEase(point) : point
}

// Convert a visible position back to time when scrubbing or changing pace.
export function phaseAt(point, direction, motion, returning = false) {
  if (direction === 'Back and forth') {
    const phase =
      motion === 'Variable speed' ? Math.acos(1 - 2 * point) / Math.PI : point
    return returning ? 2 - phase : phase
  }
  let phase = point
  if (motion === 'Variable speed' && point > 0 && point < 1) {
    let low = 0,
      high = 1
    for (let i = 0; i < 36; i++) {
      phase = (low + high) / 2
      if (loopEase(phase) < point) low = phase
      else high = phase
    }
  }
  return direction === 'Clockwise' ? phase : -phase
}

export function redirect(
  phase,
  from,
  to,
  oldMotion = preset.motion,
  newMotion = oldMotion,
) {
  const returning = from === 'Back and forth' && phase % 2 > 1
  return phaseAt(position(phase, from, oldMotion), to, newMotion, returning)
}

// The two rails leave a clear center strip. Straight paths can use the
// gaps between controls. Quadrants keep the same origin as the full circle.
export function geometry(width, height, { size, range, path }, rail = 0) {
  const pad = size / 2 + 4
  const x = (Math.max(1, width / 2 - pad) * range) / 100
  const y = (Math.max(1, height / 2 - pad) * range) / 100
  const inner = (Math.max(1, width / 2 - rail - pad) * range) / 100
  const radius = Math.min(inner, y)
  if (path === 'Full circle' || path.endsWith('quadrant'))
    return { x: radius, y: radius }
  if (path === 'Figure eight') return { x: inner, y: 1.8 * y }
  return { x, y }
}

export function displaySeconds(clock, duration) {
  return duration === null
    ? Math.floor(clock.elapsed)
    : Math.max(0, Math.ceil((clock.timerStart ?? 0) + duration - clock.elapsed))
}

export function advance(clock, seconds, settings, length, held = 0) {
  const limit = (clock.timerStart ?? 0) + (settings.duration ?? Infinity)
  const dt = Math.min(seconds, limit - clock.elapsed)
  clock.elapsed += dt
  const delta = (dt * settings.speed * 2 * Math.PI) / (15 * length)
  if (held) {
    // Move along the drawn path regardless of the automatic return stroke.
    if (settings.direction === 'Back and forth') {
      const forward = 1 - Math.abs((clock.phase % 2) - 1)
      clock.phase = Math.min(1, Math.max(0, forward + held * delta))
    } else {
      clock.phase +=
        settings.direction === 'Clockwise' ? held * delta : -held * delta
    }
  } else clock.phase += delta
  return clock.elapsed >= limit
}
