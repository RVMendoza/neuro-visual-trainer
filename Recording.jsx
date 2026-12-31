import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Video,
  VideoOff,
  Play,
  Pause,
  Download,
  ArrowLeft,
  Film,
  Square,
  X,
} from 'lucide-react'
import { canvasSize, paintFrame } from './overlay.js'
import { canSaveToPhotos, videoOptions } from './replay.js'

function release(stream) {
  stream?.getTracks().forEach((track) => track.stop())
}

export function useRecording(onStop, onSetup, onNext) {
  const camera = useRef(null),
    preview = useRef(null),
    current = useRef(null),
    request = useRef(0)
  const [phase, setPhase] = useState('off')
  const [opacity, setOpacity] = useState(30)
  const [error, fail] = useState('')
  const [replay, review] = useState(null)
  const [clips, setClips] = useState([])
  const urls = useRef(new Set())
  const recording = phase === 'recording',
    finishing = phase === 'finishing',
    ready = phase === 'ready'
  const waiting = phase === 'connecting' || phase === 'warming'
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setSlow(true), 3000)
    return () => clearTimeout(timer)
  }, [waiting])
  function disconnect() {
    request.current++
    release(camera.current)
    camera.current = null
    if (preview.current) preview.current.srcObject = null
  }
  function turnOff() {
    disconnect()
    if (current.current) finish()
    else setPhase('off')
  }
  // Only the canvas stream belongs to a take. The camera belongs to the tab.
  function finish() {
    const session = current.current
    if (!session) return
    if (session.ending) return
    session.ending = true
    setPhase('finishing')
    if (session.recorder.state !== 'inactive') session.recorder.stop()
    release(session.stream)
    onStop()
  }
  async function enable() {
    onSetup()
    fail('')
    if (
      !navigator.mediaDevices?.getUserMedia ||
      !window.MediaRecorder ||
      !HTMLCanvasElement.prototype.captureStream
    ) {
      fail(
        'This browser cannot record video here. Use a browser that supports video recording. Open the trainer on localhost or an HTTPS site.',
      )
      return
    }
    const token = ++request.current
    setSlow(false)
    setPhase('connecting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      })
      if (token !== request.current) {
        release(stream)
        return
      }
      camera.current = stream
      stream.getVideoTracks()[0].onended = () => {
        if (token !== request.current) return
        turnOff()
        fail('The camera disconnected. Reconnect the camera and try again.')
      }
      setPhase('warming')
      preview.current.srcObject = stream
      await preview.current.play()
      if (token === request.current) setPhase('ready')
    } catch (e) {
      if (token !== request.current) return
      disconnect()
      setPhase('off')
      fail(
        e.name === 'NotAllowedError'
          ? 'Allow this site to use your camera. Then try again.'
          : 'The camera is unavailable. Check the camera connection and try again.',
      )
    }
  }
  // The recording stream contains just the canvas video track. The camera
  // and target share one frame clock, including during speed changes.
  function begin(frame) {
    const canvas = document.createElement('canvas')
    Object.assign(canvas, canvasSize(frame.view))
    const ctx = canvas.getContext('2d', { alpha: false })
    const stream = canvas.captureStream(30)
    try {
      const recorder = new MediaRecorder(stream, videoOptions(MediaRecorder))
      const session = { recorder, stream, ctx, ending: false }
      const chunks = []
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      recorder.onerror = () => {
        fail('The recording stopped early. Check the replay.')
        finish()
      }
      recorder.onstop = () => {
        if (current.current !== session) return
        if (!session.ending) finish()
        current.current = null
        setPhase(
          camera.current?.getVideoTracks()[0]?.readyState === 'live'
            ? 'ready'
            : 'off',
        )
        if (!chunks.length) {
          fail('The trainer did not record any video. Try a longer take.')
          return
        }
        const type = (chunks[0].type || recorder.mimeType)
          .split(';')[0]
          .trim()
          .toLowerCase()
        const stamp = new Date().toISOString()
        const filename =
          stamp.slice(0, 10) +
          '-VisualPractice-' +
          stamp.slice(11, 19).replaceAll(':', '') +
          (type === 'video/mp4' ? '.mp4' : '.webm')
        const file = new File(chunks, filename, { type })
        const url = URL.createObjectURL(file)
        urls.current.add(url)
        const clip = { url, file, photos: canSaveToPhotos(navigator, file) }
        setClips((previous) => [...previous, clip])
        review(clip)
      }
      recorder.start(1000)
      current.current = session
      setPhase('recording')
    } catch (e) {
      release(stream)
      throw e
    }
  }
  function sample(x, y, view, running) {
    if (!running || !camera.current || (!ready && !recording)) return
    const frame = { x, y, view }
    try {
      if (!current.current && ready) begin(frame)
      const session = current.current
      if (
        session?.recorder.state === 'recording' &&
        preview.current?.readyState >= 2
      ) {
        paintFrame(session.ctx, preview.current, frame)
      }
    } catch {
      turnOff()
      fail(
        'The trainer could not record the video. Check your camera and try again.',
      )
    }
  }
  function sync(running) {
    const recorder = current.current?.recorder
    if (!recorder) return
    if (!running && recorder.state === 'recording') recorder.pause()
    if (running && recorder.state === 'paused') recorder.resume()
  }
  function discard(clip) {
    URL.revokeObjectURL(clip.url)
    urls.current.delete(clip.url)
    setClips((old) => old.filter((item) => item !== clip))
    review(null)
  }
  useEffect(() => {
    function visibility() {
      if (document.hidden) turnOff()
    }
    function shutdown() {
      const session = current.current
      current.current = null
      if (session && session.recorder.state !== 'inactive')
        session.recorder.stop()
      release(session?.stream)
      disconnect()
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', shutdown)
    return () => {
      window.removeEventListener('pagehide', shutdown)
      document.removeEventListener('visibilitychange', visibility)
      shutdown()
      urls.current.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])
  const cameraAction = recording
    ? 'Stop recording'
    : ready
      ? 'Turn camera off'
      : waiting
        ? 'Cancel camera request'
        : finishing
          ? 'Saving video'
          : 'Record video'
  const button = (
    <button
      className={'camera-button ' + phase}
      disabled={finishing}
      aria-label={cameraAction}
      onClick={recording ? finish : ready || waiting ? turnOff : enable}
    >
      {waiting ? (
        <Video className="starting-icon" />
      ) : recording ? (
        <Square fill="currentColor" />
      ) : ready ? (
        <VideoOff />
      ) : (
        <Video />
      )}
      <span>{cameraAction}</span>
    </button>
  )
  const underlay = (
    <video
      ref={preview}
      className="underlay"
      aria-hidden="true"
      muted
      playsInline
      autoPlay
      style={{ opacity: ready || recording ? opacity / 100 : 0 }}
    />
  )
  const settings = (ready || recording) && (
    <label className="slider opacity">
      Preview opacity
      <span className="value" aria-hidden="true">
        {opacity}%
      </span>
      <input
        aria-label="Preview opacity"
        aria-valuetext={opacity + '%'}
        type="range"
        min="0"
        max="100"
        step="5"
        value={opacity}
        onChange={(e) => setOpacity(+e.target.value)}
      />
    </label>
  )
  const notice = waiting ? (
    <div className="camera-start">
      <div role="status" aria-live="polite">
        <strong>
          {phase === 'warming'
            ? 'Starting the preview'
            : 'Connecting to the camera'}
        </strong>
        {slow && (
          <span>
            {phase === 'connecting'
              ? 'Allow camera access if your browser asks.'
              : 'Wait for the camera preview to appear.'}
          </span>
        )}
      </div>
      <button onClick={turnOff}>Cancel</button>
    </div>
  ) : (
    error && (
      <div className="camera-error" role="alert">
        {error}
        <button aria-label="Dismiss error" onClick={() => fail('')}>
          <X />
        </button>
      </div>
    )
  )
  const reviewButton = clips.length > 0 && (phase === 'off' || ready) && (
    <button
      className="review-last"
      aria-label="Review recordings"
      onClick={() => {
        onSetup()
        review(clips.at(-1))
      }}
    >
      <Film />
    </button>
  )
  const player = replay && (
    <Player
      clip={replay}
      clips={clips}
      review={review}
      discard={discard}
      ready={ready}
      turnOff={turnOff}
      nextTake={() => {
        review(null)
        onNext()
      }}
    />
  )
  return {
    phase,
    ready,
    waiting,
    recording,
    finishing,
    sample,
    sync,
    finish,
    button,
    underlay,
    settings,
    notice,
    player,
    reviewButton,
  }
}

function stamp(seconds) {
  const t = Math.round(seconds * 10)
  return (
    Math.floor(t / 600) + ':' + ((t % 600) / 10).toFixed(1).padStart(4, '0')
  )
}
function Player({ clip, clips, review, discard, ready, turnOff, nextTake }) {
  const video = useRef(),
    button = useRef()
  const [speed, rate] = useState(1),
    [playing, play] = useState(false),
    [time, seek] = useState(0),
    [length, duration] = useState(0)
  const [downloadOnly, setDownloadOnly] = useState(false)
  const useShareMenu = clip.photos && !downloadOnly
  async function saveVideo(event) {
    if (!useShareMenu) return
    event.preventDefault()
    const player = video.current
    player.pause()
    try {
      await navigator.share({ files: [clip.file] })
    } catch (error) {
      if (error.name !== 'AbortError' && video.current === player)
        setDownloadOnly(true)
    }
  }
  const [confirm, ask] = useState(false),
    [error, fail] = useState(false)
  useEffect(() => {
    button.current.focus()
  }, [])
  // Replace only the video so keyboard focus stays on the take selector.
  useLayoutEffect(() => {
    const el = video.current
    play(false)
    rate(1)
    seek(0)
    duration(0)
    ask(false)
    setDownloadOnly(false)
    fail(false)
    return () => el.pause()
  }, [clip.url])
  useEffect(() => {
    if (!playing) return
    let id
    function tick() {
      seek(video.current.currentTime)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing])
  function toggle() {
    const el = video.current
    if (!el.paused) {
      el.pause()
      return
    }
    el.playbackRate = speed
    el.play().catch((error) => {
      if (el === video.current && error.name !== 'AbortError') fail(true)
    })
  }
  function readLength() {
    const el = video.current
    if (Number.isFinite(el.duration) && el.duration > 0) duration(el.duration)
    else if (el.seekable.length)
      duration(el.seekable.end(el.seekable.length - 1))
  }
  return (
    <section
      className="player"
      aria-label="Session replay"
      onKeyDown={(e) => {
        if (e.key === 'Escape') review(null)
        if (e.code === 'Space' && e.target === video.current) {
          e.preventDefault()
          toggle()
        }
      }}
    >
      <video
        key={clip.url}
        ref={video}
        src={clip.url}
        muted
        playsInline
        preload="auto"
        aria-label="Video with the target and path, without audio"
        onClick={toggle}
        onPlay={() => play(true)}
        onPause={(e) => {
          play(false)
          seek(e.currentTarget.currentTime)
        }}
        onLoadedMetadata={readLength}
        onDurationChange={readLength}
        onCanPlay={readLength}
        onError={() => fail(true)}
        onSeeked={(e) => seek(e.currentTarget.currentTime)}
      />
      <div className="replay-bar">
        {ready && (
          <div className="idle-status" role="status">
            The camera is on. Recording has stopped.
          </div>
        )}
        <div className="replay-track">
          <button
            ref={button}
            aria-label={playing ? 'Pause video' : 'Play video'}
            onClick={toggle}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <input
            type="range"
            aria-label="Replay position"
            min="0"
            step=".01"
            disabled={!length}
            max={length || 1}
            value={Math.min(length, time)}
            aria-valuetext={stamp(time)}
            onChange={(e) => {
              const t = Number(e.target.value)
              video.current.currentTime = t
              seek(t)
            }}
          />
          <span>
            {stamp(time)} / {stamp(length)}
          </span>
        </div>
        <div className="replay-actions">
          <button onClick={() => review(null)}>
            <ArrowLeft />
            Practice
          </button>
          {ready && (
            <>
              <button className="next-take" onClick={nextTake}>
                <Video />
                Record next take
              </button>
              <button className="camera-idle" onClick={turnOff}>
                <VideoOff />
                Turn camera off
              </button>
            </>
          )}
          <div className="rates" role="group" aria-label="Playback speed">
            {[0.25, 0.5, 1].map((n) => (
              <button
                key={n}
                aria-pressed={speed === n}
                onClick={() => {
                  video.current.playbackRate = n
                  rate(n)
                }}
              >
                {n}×
              </button>
            ))}
          </div>
          {clips.length > 1 && (
            <select
              aria-label="Recording"
              value={clips.indexOf(clip)}
              onChange={(e) => review(clips[+e.target.value])}
            >
              {clips.map((c, i) => (
                <option key={c.url} value={i}>
                  Take {i + 1}
                </option>
              ))}
            </select>
          )}
          {confirm ? (
            <>
              <button onClick={() => ask(false)}>Keep take</button>
              <button onClick={() => discard(clip)}>Discard this take</button>
            </>
          ) : (
            <button
              onClick={() => {
                video.current.pause()
                ask(true)
              }}
            >
              Discard
            </button>
          )}
          <a
            href={clip.url}
            download={clip.file.name}
            onClick={saveVideo}
            aria-describedby={
              useShareMenu || downloadOnly ? 'save-hint' : undefined
            }
          >
            <Download />
            Save video
          </a>
        </div>
        {(useShareMenu || downloadOnly) && (
          <p id="save-hint" role="status">
            {downloadOnly
              ? 'The share menu is unavailable. Select Save video again to download the file.'
              : 'In the share menu, choose Save Video for Photos or Save to Files.'}
          </p>
        )}
        {error && (
          <p role="alert">
            The browser cannot play this video. Select Save video to save a
            copy.
          </p>
        )}
      </div>
    </section>
  )
}
