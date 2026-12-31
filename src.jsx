import { useRecording } from './Recording.jsx'
import { ControlHint } from './ControlHint.jsx'
import React, {
  useState,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  RotateCcw,
  RotateCw,
  Maximize,
  Minimize,
  Play,
  Pause,
  Square,
  Eye,
  EyeOff,
  BookOpen,
  X,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import './recording.css'
import {
  advance,
  displaySeconds,
  directions,
  geometry,
  figureEight,
  paths,
  position,
  phaseAt,
  preset,
  redirect,
} from './practice.js'

const initial = () => ({ phase: 0, elapsed: 0 })
const format = (s) =>
  [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':')
const speedLabels = {
  'Constant speed': 'Constant',
  'Variable speed': 'Variable',
}
const symbols = {
  Clockwise: RotateCw,
  Counterclockwise: RotateCcw,
  'Back and forth': ArrowLeftRight,
}
function Button({ name, children, ...props }) {
  return (
    <button type="button" aria-label={name} {...props}>
      {children}
    </button>
  )
}
function Slider({ label, value, unit, min, max, step, update, disabled }) {
  const display = value === null ? 'Unlimited' : value + unit
  return (
    <label className="slider">
      {label}
      <span className="value" aria-hidden="true">
        {display}
      </span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={display
          .replace('×', ' times normal speed')
          .replace(' px', ' pixels')
          .replace(' sec', ' seconds')}
        {...{ min, max, step, disabled }}
        value={value ?? 0}
        onChange={(e) => update(+e.target.value)}
      />
    </label>
  )
}
function Shape({ name }) {
  const quadrant = name.endsWith('quadrant')
  return (
    <svg aria-hidden="true" viewBox="-1.3 -1.3 2.6 2.6">
      {quadrant && <circle r="1" opacity=".72" strokeDasharray=".12 .18" />}
      <path d={paths[name]} strokeWidth={quadrant ? '.24' : '.15'} />
    </svg>
  )
}

function App() {
  const [settings, set] = useState(preset)
  const [status, statusTo] = useState('Ready')
  const [time, timeTo] = useState(0)
  const [hidden, hide] = useState(false)
  const [expanded, expand] = useState(false)
  const [guide, showGuide] = useState(true)
  const [bounds, measure] = useState({ width: 1, height: 1, rail: 0 })
  const reference = useRef()
  const playButton = useRef(null)
  const wasReviewing = useRef(false)
  const stage = useRef(),
    field = useRef(),
    left = useRef(),
    target = useRef(),
    line = useRef(),
    help = useRef()
  const holdStart = useRef(null)
  const clock = useRef(initial()),
    drag = useRef(null),
    held = useRef(0)
  const { path, direction, size, speed, range, duration } = settings
  const running = status === 'Running' || status === 'Manual'
  const active = running || status === 'Paused'
  const { x, y } = geometry(bounds.width, bounds.height, settings, bounds.rail)
  const [hasStarted, setHasStarted] = useState(false)
  useLayoutEffect(() => {
    if (active) setHasStarted(true)
  }, [active])
  const horizontal = path === 'Horizontal'
  const diagonal = path.startsWith('Diagonal')
  const [countdown, setCountdown] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const pending = useRef(null)
  const counting = seconds > 0
  const options = directions(path)

  const capture = useRecording(
    () => {
      held.current = 0
      drag.current = null
      statusTo((old) => (old === 'Complete' ? old : 'Stopped'))
    },
    pause,
    () => {
      reset()
      begin('Running')
      stage.current.scrollTop = 0
      window.scrollTo(0, 0)
    },
  )
  const configuringDisabled = counting || capture.finishing
  const reviewing = !!capture.player
  useLayoutEffect(() => {
    if (wasReviewing.current && !reviewing)
      playButton.current?.focus({ preventScroll: true })
    wasReviewing.current = reviewing
  }, [reviewing])

  function begin(mode) {
    if (!capture.ready || !countdown) return statusTo(mode)
    pending.current = mode
    setSeconds(3)
  }

  function cancelCountdown() {
    if (!pending.current) return
    pending.current = null
    held.current = 0
    setSeconds(0)
  }

  useEffect(() => {
    if (!counting) return
    if (!capture.ready || capture.player) return cancelCountdown()
    const timer = setTimeout(() => {
      const mode = pending.current
      if (!mode || document.hidden) return cancelCountdown()
      if (seconds > 1) return setSeconds(seconds - 1)
      pending.current = null
      setSeconds(0)
      statusTo(mode)
    }, 1000)
    return () => clearTimeout(timer)
  }, [seconds, capture.ready, !!capture.player])

  function reset(next = settings) {
    clock.current = initial()
    held.current = 0
    drag.current = null
    timeTo(next.duration ?? 0)
    statusTo('Ready')
    set(next)
  }
  function change(key, value) {
    const next = { ...settings, [key]: value }
    if (key === 'path') {
      const allowed = directions(value)
      if (!active || !allowed.includes(direction)) next.direction = allowed[0]
      if (!active) return reset(next)
    }
    if (key === 'duration') {
      if (!active) return reset(next)
      clock.current.timerStart = clock.current.elapsed
      timeTo(displaySeconds(clock.current, value))
    }
    if (next.direction !== direction || next.motion !== settings.motion) {
      clock.current.phase = redirect(
        clock.current.phase,
        direction,
        next.direction,
        settings.motion,
        next.motion,
      )
    }
    set(next)
  }
  function pause() {
    cancelCountdown()
    held.current = 0
    drag.current = null
    if (running) statusTo('Paused')
  }
  function toggle() {
    if (capture.waiting || capture.finishing) return
    if (counting || running) return pause()
    if (!active) reset()
    begin('Running')
  }
  function hold(sign) {
    if (counting || capture.waiting || capture.finishing) return
    if (!active) reset()
    holdStart.current = { ...clock.current }
    held.current = sign
    begin('Manual')
  }
  function stepTarget(sign, phase) {
    const fraction = position(phase, direction, settings.motion) + sign / 40
    const point =
      options.length === 1
        ? Math.max(0, Math.min(1, fraction))
        : ((fraction % 1) + 1) % 1
    clock.current.phase = phaseAt(point, direction, settings.motion)
    draw()
  }
  function release(sign, allowStep = true) {
    if (held.current === sign) {
      if (pending.current) return cancelCountdown()
      const start = holdStart.current
      if (allowStep && start && clock.current.elapsed - start.elapsed < 0.12)
        stepTarget(sign, start.phase)
      held.current = 0
      statusTo((old) => (old === 'Manual' ? 'Paused' : old))
    }
  }
  // Measure the figure eight at its displayed aspect ratio so equal distances
  // along the path take equal time even on a narrow screen.
  const eight = path === 'Figure eight'
  const curve = eight ? figureEight(x, y) : paths[path]
  const view = React.useMemo(
    () => ({
      name: path,
      scaleX: eight ? 1 : x,
      scaleY: eight ? 1 : y,
      width: bounds.width,
      height: bounds.height,
      size,
      curve,
      transform: eight ? undefined : `scale(${x} ${y})`,
    }),
    [path, bounds, size, curve, eight, x, y],
  )
  function draw() {
    const lineNode = line.current
    const p = lineNode.getPointAtLength(
      position(clock.current.phase, direction, settings.motion) *
        lineNode.getTotalLength(),
    )
    capture.sample(eight ? p.x : p.x * x, eight ? p.y : p.y * y, view, running)
    target.current.setAttribute(
      'transform',
      `translate(${eight ? p.x : p.x * x} ${eight ? p.y : p.y * y})`,
    )
  }
  useLayoutEffect(() => {
    function read() {
      const { width, height } = field.current.getBoundingClientRect()
      const rail = left.current.getBoundingClientRect()
      measure({
        width,
        height,
        rail:
          rail.top < field.current.getBoundingClientRect().bottom && rail.width
            ? rail.right + 8
            : 0,
      })
    }
    const observer = new ResizeObserver(read)
    observer.observe(field.current)
    observer.observe(left.current)
    read()
    return () => observer.disconnect()
  }, [path, expanded])

  useLayoutEffect(() => {
    if (capture.player) return
    if (status === 'Complete' && capture.recording) capture.finish()
    else capture.sync(running)
    draw()
  }, [settings, status, view, capture.phase, !!capture.player])

  // Read the latest controls without restarting the clock on each slider input.
  const stepFrame = useEffectEvent((seconds) => {
    const length = (eight ? reference : line).current.getTotalLength()
    const done = advance(clock.current, seconds, settings, length, held.current)
    draw()
    timeTo(displaySeconds(clock.current, duration))
    if (done) {
      held.current = 0
      statusTo('Complete')
    }
    return done
  })

  useLayoutEffect(() => {
    if (!running || capture.player) return
    let last = performance.now()
    let frame
    function tick(now) {
      const seconds = Math.max(0, now - last) / 1000
      last = now
      if (!stepFrame(seconds)) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, !!capture.player])

  useEffect(() => {
    function down(e) {
      if (
        document.querySelector('.player,dialog[open]') ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target.matches('input[type=range]')
      )
        return
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        if (!e.repeat) hold(e.key === 'ArrowRight' ? 1 : -1)
      } else if (e.code === 'Space' && !e.target.matches('button,input')) {
        e.preventDefault()
        if (!e.repeat) toggle()
      }
    }
    function up(e) {
      if (e.key === 'ArrowLeft') release(-1)
      if (e.key === 'ArrowRight') release(1)
    }
    function blur() {
      if (held.current || document.hidden || drag.current) pause()
    }
    function screen() {
      expand(!!document.fullscreenElement)
    }
    function escape(e) {
      if (e.key === 'Escape' && counting) return cancelCountdown()
      if (
        e.key === 'Escape' &&
        !document.fullscreenElement &&
        !help.current.open
      )
        expand(false)
    }
    const listeners = [
      [window, 'keydown', down],
      [window, 'keyup', up],
      [window, 'blur', blur],
      [document, 'visibilitychange', blur],
      [document, 'fullscreenchange', screen],
      [window, 'keydown', escape],
    ]
    for (const [el, type, fn] of listeners) el.addEventListener(type, fn)
    return () => {
      for (const [el, type, fn] of listeners) el.removeEventListener(type, fn)
    }
  }, [settings, status, capture.phase, countdown, counting])

  async function fullscreen() {
    if (document.fullscreenElement) return document.exitFullscreen()
    if (expanded) return expand(false)
    expand(true)
    try {
      await stage.current.requestFullscreen?.()
    } catch {
      /* Use the viewport fallback. */
    }
  }
  function scrub(e) {
    if (!drag.current) return
    const delta =
      (e.clientX - drag.current.x) / (field.current.clientWidth * 0.7)
    if (!drag.current.started) {
      const dx = Math.abs(e.clientX - drag.current.x)
      if (dx < 5 || dx <= Math.abs(e.clientY - drag.current.y)) return
      drag.current.started = true
      held.current = 0
      if (!active) {
        clock.current = initial()
        timeTo(duration ?? 0)
      }
      statusTo('Paused')
    }
    const fraction = drag.current.point + delta
    const point =
      options.length === 1
        ? Math.min(1, Math.max(0, fraction))
        : ((fraction % 1) + 1) % 1
    clock.current.phase = phaseAt(point, direction, settings.motion)
    draw()
  }
  function arrow(sign) {
    const Icon = sign < 0 ? ArrowLeft : ArrowRight
    return (
      <Button
        name={sign < 0 ? 'Hold to move backward' : 'Hold to move forward'}
        className={
          status === 'Manual' && held.current === sign ? 'hold pressed' : 'hold'
        }
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          hold(sign)
        }}
        onPointerUp={() => release(sign)}
        onPointerCancel={() => release(sign, false)}
        onLostPointerCapture={() => release(sign, false)}
        onKeyDown={(e) => {
          if ([' ', 'Enter'].includes(e.key)) {
            e.preventDefault()
            if (!e.repeat) hold(sign)
          }
        }}
        onKeyUp={(e) => {
          if ([' ', 'Enter'].includes(e.key)) release(sign)
        }}
        onBlur={() => release(sign, false)}
        onClick={(e) => {
          if (counting || e.detail !== 0 || held.current) return
          if (!active) reset()
          stepTarget(sign, clock.current.phase)
          statusTo('Paused')
        }}
      >
        <Icon />
      </Button>
    )
  }
  const readyToRecord =
    capture.ready && !running && !counting && !capture.player
  const action = readyToRecord
    ? 'Record'
    : counting
      ? 'Cancel countdown'
      : running
        ? 'Pause'
        : status === 'Paused'
          ? 'Resume'
          : 'Play'
  // Keep the instructions inside the circle and clear of the camera preview.
  const showIntro =
    !hasStarted &&
    status === 'Ready' &&
    capture.phase === 'off' &&
    path === 'Full circle' &&
    x >= 112 &&
    !hidden
  const transport = (
    <div className="transport" role="group" aria-label="Session controls">
      <div className="mobile-hold">{arrow(-1)}</div>
      <Button
        className="transport-action"
        name="Reset"
        disabled={configuringDisabled || capture.recording}
        onClick={() => reset()}
      >
        <RotateCcw aria-hidden="true" />
        Reset
      </Button>
      <Button
        disabled={capture.waiting || capture.finishing}
        ref={playButton}
        aria-describedby={showIntro ? 'practice-instructions' : undefined}
        name={action}
        aria-description={
          readyToRecord
            ? 'Press Record to start a video without audio.'
            : undefined
        }
        className="play"
        onClick={toggle}
      >
        {readyToRecord ? (
          <span className="record-dot" aria-hidden="true" />
        ) : counting ? (
          <X />
        ) : running ? (
          <Pause />
        ) : (
          <Play />
        )}
        {!counting && action}
      </Button>
      <Button
        className="transport-action"
        name="Stop"
        aria-description={
          capture.recording
            ? running
              ? 'Press Stop to end the recording.'
              : 'Press Resume to continue. Press Stop to review the take.'
            : undefined
        }
        disabled={!active && !counting}
        onClick={() => {
          held.current = 0
          if (counting) return cancelCountdown()
          if (capture.recording) capture.finish()
          else statusTo('Stopped')
        }}
      >
        <Square aria-hidden="true" />
        Stop
      </Button>
      <div className="mobile-hold">{arrow(1)}</div>
    </div>
  )
  const tools = (
    <nav aria-label="Practice tools">
      {capture.button}
      <Button
        aria-haspopup="dialog"
        name="Practice guide"
        onClick={() => {
          pause()
          help.current.showModal()
        }}
      >
        <BookOpen />
      </Button>
      <Button
        className="options-toggle"
        aria-expanded={!hidden}
        aria-controls="movement adjustments"
        name={hidden ? 'Show options' : 'Hide options'}
        onClick={() => hide(!hidden)}
      >
        {hidden ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
        {hidden ? 'Show options' : 'Hide options'}
      </Button>
      <Button
        name={expanded ? 'Exit fullscreen' : 'Enter fullscreen'}
        onClick={fullscreen}
      >
        {expanded ? <Minimize /> : <Maximize />}
      </Button>
    </nav>
  )
  const timeDisplay = (
    <div className="time">
      <span
        role="timer"
        aria-label={duration === null ? 'Elapsed time' : 'Time remaining'}
      >
        {format(time)}
      </span>
      <span role="status">
        {counting
          ? `Recording in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}`
          : capture.recording
            ? running
              ? 'Recording'
              : 'Recording paused'
            : capture.ready
              ? 'Ready to record'
              : capture.waiting
                ? 'Connecting'
                : capture.finishing
                  ? 'Saving video'
                  : status === 'Manual'
                    ? 'Manual control'
                    : status}
      </span>
    </div>
  )
  const directionButtons = (
    <div className="directions" role="group" aria-label="Direction">
      {Object.entries(symbols).map(([name, Icon]) => (
        <Button
          key={name}
          name={name}
          disabled={!options.includes(name)}
          aria-pressed={direction === name}
          onClick={() => change('direction', name)}
        >
          <Icon />
        </Button>
      ))}
    </div>
  )
  return (
    <main
      ref={stage}
      className={[
        capture.player ? 'reviewing' : '',
        capture.ready || capture.recording ? 'camera-on' : '',
        hidden ? 'hidden' : '',
        expanded ? 'expanded' : '',
        horizontal ? 'horizontal' : '',
        path === 'Vertical' || diagonal ? 'tall' : '',
        diagonal ? (path === 'Diagonal up' ? 'up' : 'down') : '',
      ].join(' ')}
    >
      <div
        className="field"
        ref={field}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          if (counting) return
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            point: position(clock.current.phase, direction, settings.motion),
          }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={scrub}
        onLostPointerCapture={() => (drag.current = null)}
      >
        {capture.underlay}
        {showIntro && (
          <div id="practice-intro" style={{ maxWidth: x * 1.65 }}>
            <div id="practice-instructions">
              <strong>Follow the target with your eyes.</strong>
              <span>Keep your head still.</span>
            </div>
            <Button
              name="Start practice"
              aria-describedby="practice-instructions"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                toggle()
                if (event.detail === 0)
                  playButton.current?.focus({ preventScroll: true })
              }}
            >
              <Play aria-hidden="true" />
              Start practice
            </Button>
          </div>
        )}
        {counting && (
          <div className="countdown" aria-hidden="true">
            {seconds}
          </div>
        )}
        <svg
          width="100%"
          height="100%"
          role="img"
          aria-label={`${path}. ${direction}. ${settings.motion}. The target diameter is ${size} pixels.`}
        >
          {eight && (
            <defs>
              <path ref={reference} d={paths[path]} />
            </defs>
          )}
          <svg x="50%" y="50%" overflow="visible">
            <g opacity={guide ? 1 : 0} fill="none" stroke="#858f93">
              <path
                ref={line}
                d={curve}
                transform={eight ? undefined : `scale(${x} ${y})`}
                strokeWidth="1.75"
                vectorEffect="non-scaling-stroke"
              />
              {!running && !showIntro && <path d="M-6 0H6 M0 -6V6" />}
            </g>
            <g ref={target}>
              <circle
                r={size / 2}
                fill="#ffda58"
                stroke="#141719"
                strokeWidth="1.5"
              />
            </g>
          </svg>
        </svg>
      </div>
      <div className="mobile-row">
        {timeDisplay}
        {capture.reviewButton}
        {transport}
        {tools}
        {hidden && options.length > 1 && (
          <Button
            className="reverse"
            name="Reverse direction"
            onClick={() =>
              change(
                'direction',
                direction === 'Clockwise' ? 'Counterclockwise' : 'Clockwise',
              )
            }
          >
            {direction === 'Clockwise' ? <RotateCcw /> : <RotateCw />}
          </Button>
        )}
      </div>
      <aside id="movement" className="left" ref={left} aria-label="Movement">
        <div className="paths">
          <h1>
            <span className="sr-only">Visual Trainer. Selected path. </span>
            {path}
          </h1>
          <div className="shapes" role="group" aria-label="Path">
            {Object.keys(paths).map((name) => (
              <Button
                key={name}
                name={name}
                disabled={configuringDisabled}
                aria-pressed={path === name}
                onClick={() => change('path', name)}
              >
                <Shape name={name} />
              </Button>
            ))}
          </div>
        </div>
        <div className="movement">
          <h2>Direction</h2>
          {directionButtons}
          <div className="hold-group">
            <h2>Hold to move</h2>
            <div>
              {arrow(-1)}
              {arrow(1)}
            </div>
          </div>
        </div>
      </aside>
      <aside id="adjustments" className="right" aria-label="Adjustments">
        <div className="upper">
          <div className="pace" role="group" aria-label="Speed pattern">
            {Object.entries(speedLabels).map(([motion, label]) => (
              <Button
                key={motion}
                name={label}
                aria-pressed={settings.motion === motion}
                onClick={() => change('motion', motion)}
              >
                {label}
              </Button>
            ))}
          </div>
          <Slider
            label="Speed"
            min={0.5}
            max={3}
            step={0.25}
            value={speed}
            unit="×"
            update={(v) => change('speed', v)}
          />
          <Slider
            label="Movement range"
            min={20}
            max={100}
            step={5}
            value={range}
            unit="%"
            update={(v) => change('range', v)}
          />
          {(capture.ready || capture.recording) && (
            <label className="switch">
              <input
                type="checkbox"
                aria-label="3-second countdown"
                checked={countdown}
                onChange={(e) => {
                  cancelCountdown()
                  setCountdown(e.target.checked)
                }}
              />
              3-second countdown
            </label>
          )}
        </div>
        <div className="lower">
          <Slider
            label="Target size"
            min={12}
            max={64}
            step={2}
            value={size}
            unit=" px"
            update={(v) => change('size', v)}
          />
          <Slider
            label="Duration"
            min={0}
            max={120}
            step={5}
            value={duration}
            unit=" sec"
            disabled={configuringDisabled}
            update={(v) => change('duration', v || null)}
          />
          {capture.settings}
          <label className="switch">
            <input
              type="checkbox"
              checked={guide}
              onChange={(e) => showGuide(e.target.checked)}
            />
            Show path
          </label>
        </div>
      </aside>
      {capture.notice}
      {capture.player}
      <ControlHint
        key={`${action}-${capture.phase}`}
        recordingHint={readyToRecord || capture.recording}
      />
      <dialog ref={help} aria-label="Practice guide">
        <Button name="Close" onClick={() => help.current.close()}>
          <X />
        </Button>
        <h2>Practice guide</h2>
        <h3>Try one lap</h3>
        <p>Start a new session with the camera off.</p>
        <ol>
          <li>
            Select <strong>Full circle</strong>.
          </li>
          <li>
            Set <strong>Speed</strong> to 1×.
          </li>
          <li>
            Set <strong>Duration</strong> to 15 seconds.
          </li>
          <li>
            Press <strong>Play</strong>.
          </li>
          <li>Follow the target with your eyes. Keep your head still.</li>
        </ol>
        <p>
          At these settings, the target stops after one lap. If you start to
          turn your head, reduce <strong>Movement range</strong>.
        </p>
        <details>
          <summary>Adjust the exercise</summary>
          <p>
            On a computer, select a path on the left. Use the sliders on the
            right. On a phone, scroll below the target.
          </p>
          <ul>
            <li>
              Select <strong>Constant</strong> to keep one speed.
            </li>
            <li>
              Select <strong>Variable</strong> to let the target speed up and
              slow down gradually.
            </li>
            <li>
              Use <strong>Target size</strong> to change the diameter of the
              target.
            </li>
            <li>
              Set <strong>Duration</strong> to change the time remaining. Select{' '}
              <strong>Unlimited</strong> to practice without a time limit.
            </li>
          </ul>
          <p>
            For a circle or figure eight, select <strong>Clockwise</strong>,{' '}
            <strong>Counterclockwise</strong> or <strong>Back and forth</strong>
            . On a line or a quarter circle, the target reverses at each end.
          </p>
          <p>
            Select <strong>Hide options</strong> to hide the settings. Select{' '}
            <strong>Show options</strong> to restore them.
          </p>
        </details>
        <details>
          <summary>Pause, resume or stop</summary>
          <p>
            You can change the path and settings while the target moves or while
            the session is paused.
          </p>
          <ul>
            <li>
              <strong>Pause</strong> holds the target in place and pauses the
              timer.
            </li>
            <li>
              <strong>Resume</strong> continues from the same position.
            </li>
            <li>
              <strong>Stop</strong> ends the session.
            </li>
            <li>
              <strong>Reset</strong> returns the target and timer to the start.
              You cannot reset during a recording.
            </li>
          </ul>
        </details>
        <details>
          <summary>Move the target manually</summary>
          <p>Use the arrows on the screen or the left and right arrow keys.</p>
          <ul>
            <li>Tap an arrow to move one step.</li>
            <li>Hold an arrow to move continuously.</li>
            <li>Release the arrow to pause.</li>
          </ul>
          <p>You can also drag left or right across the practice area.</p>
          <p>
            Press <strong>Tab</strong> to move between controls. When a slider
            has focus, the arrow keys adjust the slider. Press{' '}
            <strong>Escape</strong> to dismiss a tooltip.
          </p>
        </details>
        <details>
          <summary>Record a take</summary>
          <p>
            A take is one video recording. The trainer does not record audio.
          </p>
          <ol>
            <li>
              Select <strong>Record video</strong>.
            </li>
            <li>Allow camera access if your browser asks.</li>
            <li>Check your position in the preview.</li>
            <li>
              If you need time to get ready, select{' '}
              <strong>3-second countdown</strong>.
            </li>
            <li>
              Press <strong>Record</strong> or hold an arrow to start recording.
            </li>
            <li>
              Press <strong>Stop</strong> to end the take and open the replay.
            </li>
          </ol>
          <p>
            To take a break, press <strong>Pause</strong>. Press{' '}
            <strong>Resume</strong> to continue the same take.
          </p>
          <p>
            The camera stays on between takes. Select{' '}
            <strong>Record next take</strong> to record again. Select{' '}
            <strong>Turn camera off</strong> when you finish.
          </p>
          <p>Switching tabs stops the recording and turns off the camera.</p>
        </details>
        <details>
          <summary>Review and save a take</summary>
          <p>
            <strong>
              Save each take you want to keep before you reload or close this
              tab.
            </strong>{' '}
            The trainer stores recordings only in this tab.
          </p>
          <ol>
            <li>
              If you are on the practice screen, select{' '}
              <strong>Review recordings</strong>.
            </li>
            <li>If you recorded several takes, select a take.</li>
            <li>
              Press <strong>Play video</strong>. For slow motion, select 0.5× or
              0.25×.
            </li>
            <li>
              Select <strong>Save video</strong>.
            </li>
          </ol>
          <p>
            If your iPhone or iPad opens the share menu, select{' '}
            <strong>Save Video</strong> for Photos or{' '}
            <strong>Save to Files</strong> for a file. Otherwise, the browser
            downloads the video.
          </p>
          <p>
            The saved video includes the target and path. Preview opacity and
            playback speed do not change the saved video.
          </p>
        </details>
        <p>
          This trainer is a visual tracking practice aid. It does not measure
          eye movement, diagnose conditions or provide treatment.
        </p>
      </dialog>
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)
