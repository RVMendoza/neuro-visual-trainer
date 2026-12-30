import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Maximize,
  Minimize,
  Play,
  Pause,
  Square,
  RotateCcw,
  ChevronDown,
  X,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import {
  advance,
  directions,
  paths,
  position,
  preset,
  presets,
} from './practice.js'

function Slider({ label, value, min, max, step, display, update, disabled }) {
  return (
    <label className="slider">
      {label}
      <output>{display}</output>
      <input
        aria-label={label}
        type="range"
        {...{ min, max, step, value, disabled }}
        aria-valuetext={display}

        onChange={(e) => update(+e.target.value)}
      />
    </label>
  )
}

function Choice({ label, options, value, update, disabled }) {
  return (
    <label>
      {label}
      <span className="select">
        <span aria-hidden="true">{value}</span>
        <select
          aria-label={label}
          value={value}
          onChange={(e) => update(e.target.value)}
          disabled={disabled}
        >
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <ChevronDown />
      </span>
    </label>
  )
}

const initial = () => ({ elapsed: 0, phase: 0 })
const format = (s) =>
  [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':')
function App() {
  const [settings, set] = useState(preset)
  const [status, statusTo] = useState('Ready')
  const [remaining, timeTo] = useState(preset.duration)
  const [expanded, expand] = useState(false)
  const [guide, showGuide] = useState(true)
  const [radius, resize] = useState(1)
  const stage = useRef(),
    field = useRef(),
    line = useRef(),
    target = useRef(),
    help = useRef(),
    menu = useRef()

  const clock = useRef(initial()),
    drag = useRef(null)
  const { path, direction, mode, size, range, speed, duration } = settings
  const running = status === 'Running',
    active = running || status === 'Paused'
  const manual = mode === 'Manual'
  const options = directions(path)

  function reset(next = settings) {
    clock.current = initial()
    statusTo('Ready')
    timeTo(next.duration)
    set(next)
  }
  function change(key, value) {
    const next = { ...settings, [key]: value }
    if (key === 'path') next.direction = directions(value)[0]
    if (['path', 'duration', 'direction', 'mode'].includes(key)) reset(next)
    else set(next)
  }
  function toggle() {
    if (!active) reset()

    statusTo(running ? 'Paused' : 'Running')
  }
  function draw() {
    const route = line.current
    const point = route.getPointAtLength(
      position(clock.current.phase, direction) * route.getTotalLength(),
    )
    target.current.setAttribute(
      'transform',
      `translate(${point.x * radius} ${point.y * radius})`,
    )
  }

  useLayoutEffect(() => {
    const observer = new ResizeObserver(
      ([
        {
          contentRect: { width, height },
        },
      ]) => {
        resize(
          Math.max(1, ((Math.min(width, height) - size - 32) * range) / 200),
        )
      },
    )
    observer.observe(field.current)
    return () => observer.disconnect()
  }, [range, size])

  useLayoutEffect(() => {
    draw()
    if (!running) return
    const length = line.current.getTotalLength()
    let last = performance.now(),
      frame
    function tick(now) {
      const done = advance(
        clock.current,
        Math.max(0, now - last) / 1000,
        settings,
        length,
      )
      last = now
      draw()
      timeTo(Math.ceil(duration - clock.current.elapsed))
      if (done) statusTo('Complete')
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [settings, status, radius])

  useEffect(() => {
    function visibility() {
      if (document.hidden)
        statusTo((old) => (old === 'Running' ? 'Paused' : old))
    }
    function fullscreen() {
      expand(!!document.fullscreenElement)
    }
    function escape(e) {
      if (
        e.key === 'Escape' &&
        !document.fullscreenElement &&
        !document.querySelector('dialog[open]')
      )
        expand(false)
    }
    document.addEventListener('visibilitychange', visibility)
    document.addEventListener('fullscreenchange', fullscreen)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      document.removeEventListener('fullscreenchange', fullscreen)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  async function fullscreen() {
    if (document.fullscreenElement) return document.exitFullscreen()
    if (expanded) return expand(false)
    expand(true)
    try {
      await stage.current.requestFullscreen?.()
    } catch {
      /* retain viewport layout */
    }
  }
  function openDialog(ref) {
    if (running) statusTo('Paused')
    ref.current.showModal()
  }
  function move(delta) {
    if (!running || !manual) return
    clock.current.phase += delta
    draw()
  }
  const [hidden, hide] = useState(false)
  const StartIcon = running ? Pause : Play
  return (
    <>
      <main
        ref={stage}
        aria-label="Visual Trainer"
        className={hidden ? 'minimal' : 'setup'}
      >
        <section>
          <header>
            <div className="choices">
              {' '}
              <Choice
                label="Path"

                options={Object.keys(paths)}
                value={path}
                disabled={active}
                update={(v) => change('path', v)}
              />
              <Choice
                label="Direction"

                options={options}
                value={direction}
                disabled={active || options.length === 1}
                update={(v) => change('direction', v)}
              />
              <Choice
                label="Mode"
                options={['Automatic', 'Manual']}
                value={mode}
                disabled={active}
                update={(v) => change('mode', v)}
              />
            </div>
            <nav>
              <button className="presets" onClick={() => openDialog(menu)}>
                Presets
                <ChevronDown />
              </button>
              <button
                aria-label="Practice guide"
                title="Practice guide"
                onClick={() => openDialog(help)}
              >
                <BookOpen />
              </button>
              <button className="visibility" onClick={() => hide(!hidden)}>
                {hidden ? 'Show options' : 'Hide options'}
              </button>
              <button
                title={expanded ? 'Exit fullscreen' : 'Enter fullscreen'}
                onClick={fullscreen}
                aria-label={expanded ? 'Exit fullscreen' : 'Enter fullscreen'}
              >
                {expanded ? <Minimize /> : <Maximize />}
              </button>
            </nav>
          </header>
          <div
            className="field"
            ref={field}
            tabIndex={manual ? 0 : undefined}
            aria-label={
              manual
                ? 'Drag horizontally or use the left and right arrow keys'
                : undefined
            }
            style={{ touchAction: manual && running ? 'none' : 'auto' }}
            onKeyDown={(e) => {
              if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault()
                move(e.key === 'ArrowLeft' ? -0.025 : 0.025)
              }
            }}
            onPointerDown={(e) => {
              if (!manual || !running) return
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = e.clientX
            }}
            onLostPointerCapture={() => (drag.current = null)}
            onPointerMove={(e) => {
              if (drag.current === null) return
              move(
                (e.clientX - drag.current) / (field.current.clientWidth * 0.7),
              )
              drag.current = e.clientX
            }}
          >
            <svg width="100%" height="100%" aria-hidden="true">
              <svg x="50%" y="50%" overflow="visible">
                <g opacity={guide ? 1 : 0} fill="none" stroke="#606769">
                  <path
                    ref={line}
                    d={paths[path]}
                    transform={`scale(${radius})`}
                    strokeWidth="1.25"

                    vectorEffect="non-scaling-stroke"
                  />
                  {!running && <path d="M-7 0H7 M0 -7V7" strokeWidth="1.5" />}
                </g>
                <g ref={target}>
                  <circle r={size / 2} fill="#ffda58" />
                </g>
              </svg>
            </svg>
          </div>

          {manual && <div className="hint">Drag left or right</div>}
          <div className="adjustments">
            {' '}
            <Slider
              label="Speed"
              min={0.5}
              max={3}
              step={0.25}
              value={speed}
              disabled={manual}
              display={manual ? 'Manual' : speed === 1 ? 'Slow' : speed + '×'}
              update={(v) => change('speed', v)}
            />
            <Slider
              label="Movement range"
              min={20}
              max={100}
              step={5}
              value={range}
              display={range + '%'}
              update={(v) => change('range', v)}
            />
            <Slider
              label="Target size"
              min={12}
              max={64}
              step={2}
              value={size}
              display={size + ' px'}
              update={(v) => change('size', v)}
            />
            <Slider
              label="Duration"
              min={5}
              max={120}
              step={5}
              value={duration}
              disabled={active}
              display={duration + ' sec'}
              update={(v) => change('duration', v)}
            />
          </div>
          <footer>
            <div className="time">
              {format(remaining)}
              <small role="status">{status}</small>
            </div>
            <div className="controls">
              <button className="primary" onClick={toggle}>
                <StartIcon fill="currentColor" />
                {running ? 'Pause' : status === 'Paused' ? 'Resume' : 'Start'}
              </button>
              <button onClick={() => reset()}>
                <RotateCcw />
                Reset
              </button>
              <button disabled={!active} onClick={() => statusTo('Stopped')}>
                <Square fill="currentColor" />
                Stop
              </button>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={guide}
                onChange={(e) => showGuide(e.target.checked)}
              />
              Show path
            </label>
          </footer>
        </section>
        <dialog ref={menu} aria-label="Presets">
          <button
            className="close"
            aria-label="Close"
            onClick={() => menu.current.close()}
          >
            <X />
          </button>
          <h2>Presets</h2>
          <p>
            Choose a preset to reset the session. Use Path to select any route.
          </p>
          {Object.entries(presets).map(([name, s]) => (
            <button
              className="option"
              key={name}
              onClick={() => {
                reset(s)
                menu.current.close()
              }}
            >
              {name}
            </button>
          ))}
        </dialog>
        <dialog ref={help} aria-label="Practice guide">
          <button
            className="close"
            aria-label="Close"
            onClick={() => help.current.close()}
          >
            <X />
          </button>
          <h2>Practice guide</h2>
          <p>
            Keep your head centered. Follow the target with your eyes. Reduce
            the movement range if your head starts to turn.
          </p>
          <p>
            For an upper-left arc, open Presets and choose Upper-left pursuit.
            The target travels between the left and top of the circle.
          </p>
          <p>
            In Manual mode, press Start. Drag left or right across the practice
            area, or focus it and use the arrow keys. Reverse your drag to
            reverse the target.
          </p>
          <p>
            Pause to take a break. Stop ends the session. Reset returns the
            target and timer to the start.
          </p>
          <p>
            This tool is for singing practice only. It does not diagnose or
            treat medical conditions.
          </p>
        </dialog>
      </main>
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
