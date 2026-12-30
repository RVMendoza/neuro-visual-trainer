export const upperLeft = {
  path: 'Upper-left quadrant',
  direction: 'Back and forth',
  speed: 1,
  range: 80,
  size: 32,
  duration: 15,
  mode: 'Automatic',
}

export const preset = {
  ...upperLeft,
  path: 'Full circle',
  direction: 'Clockwise',
}
export const presets = {
  'Full circle': preset,
  'Upper-left pursuit': upperLeft,
  'Horizontal sweep': { ...upperLeft, path: 'Horizontal' },
  'Figure eight': { ...preset, path: 'Figure eight' },
}

export const paths = {
  'Upper-left quadrant': 'M-1 0 A1 1 0 0 1 0 -1',
  'Upper-right quadrant': 'M0 -1 A1 1 0 0 1 1 0',
  'Lower-right quadrant': 'M1 0 A1 1 0 0 1 0 1',
  'Lower-left quadrant': 'M0 1 A1 1 0 0 1 -1 0',
  'Full circle': 'M0 -1 A1 1 0 1 1 0 1 A1 1 0 1 1 0 -1',
  Horizontal: 'M-1 0 L1 0',
  Vertical: 'M0 1 L0 -1',
  'Diagonal up': 'M-1 1 L1 -1',
  'Diagonal down': 'M-1 -1 L1 1',
  'Figure eight': 'M0 0 C1.333 -1.4 1.333 1.4 0 0 C-1.333 -1.4 -1.333 1.4 0 0',
}

export function directions(path) {
  return ['Full circle', 'Figure eight'].includes(path)
    ? ['Clockwise', 'Counterclockwise', 'Back and forth']
    : ['Back and forth']
}

export function position(phase, direction) {
  if (direction === 'Back and forth') return (1 - Math.cos(Math.PI * phase)) / 2
  return (((direction === 'Clockwise' ? phase : -phase) % 1) + 1) % 1
}

export function advance(clock, seconds, settings, length) {
  const dt = Math.min(seconds, settings.duration - clock.elapsed)
  clock.elapsed += dt
  if (settings.mode === 'Automatic')
    clock.phase += (dt * settings.speed * Math.PI) / (6 * length)
  return clock.elapsed >= settings.duration
}
