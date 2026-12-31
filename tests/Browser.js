// This page runs only on the development server. Use a real video encoder
// with generated frames so tests never need access to a physical camera.
function installCamera() {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  const ctx = canvas.getContext('2d')
  const camera = {
    requests: 0,
    async getUserMedia({ audio, video }) {
      this.requests++
      if (audio !== false || !video) throw Error('Expected video only')
      if (this.denied) throw new DOMException('Denied', 'NotAllowedError')
      const stream = canvas.captureStream(30)
      this.stream = stream
      if (this.waitForPermission) await this.waitForPermission
      function paint() {
        if (!stream.active) return
        ctx.fillStyle = '#345'
        ctx.fillRect(0, 0, 640, 360)
        ctx.fillStyle = 'white'
        ctx.fillRect(0, 0, performance.now() % 640, 10)
        requestAnimationFrame(paint)
      }
      paint()
      return stream
    },
  }
  Object.defineProperty(navigator, 'mediaDevices', { value: camera })
}

if (location.search === '?fixture') {
  installCamera()
  await import('../src.jsx')
} else {
  const report = document.createElement('pre')
  const frame = document.createElement('iframe')
  frame.title = 'Synthetic video test'
  frame.width = 1280
  frame.height = 800
  frame.src = '?fixture'
  document.body.append(report, frame)
  const log = (message) => (report.textContent += message + '\n')
  try {
    await run(frame, log)
    log('All browser checks passed')
  } catch (error) {
    log('FAIL ' + error.message)
    throw error
  } finally {
    frame.contentWindow.navigator.mediaDevices?.stream
      ?.getTracks()
      .forEach((track) => track.stop())
  }
}

async function run(frame, log) {
  const win = frame.contentWindow
  const find = (s) => win.document.querySelector(s)
  const all = (s) => Array.from(win.document.querySelectorAll(s))
  const control = (name) =>
    find('[aria-label="' + name + '"]') ||
    all('button').find((b) => b.textContent.trim() === name)
  const status = () => find('.time [role=status]')?.textContent
  const timer = () => find('[role=timer]').textContent
  const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
  function check(ok, message) {
    if (!ok) throw Error(message)
  }
  async function until(condition, message, timeout = 5000) {
    const end = performance.now() + timeout
    while (!condition()) {
      check(performance.now() < end, message + ' (' + status() + ')')
      await tick()
    }
  }
  async function click(name) {
    const el = control(name)
    check(el && !el.disabled, 'Unavailable control ' + name)
    el.click()
    await tick()
    await tick()
  }
  async function change(name, value) {
    const el = control(name)
    check(el && !el.disabled, 'Unavailable input ' + name)
    Object.getOwnPropertyDescriptor(
      win.HTMLInputElement.prototype,
      'value',
    ).set.call(el, value)
    el.dispatchEvent(new win.Event('input', { bubbles: true }))
    await tick()
    check(el.value === String(value), 'Input did not change ' + name)
  }
  await until(() => control('Play'), 'Trainer failed to load')
  const camera = win.navigator.mediaDevices
  check(
    status() === 'Ready' && control('Duration').value === '0',
    'Default state',
  )
  check(
    control('Constant')?.getAttribute('aria-pressed') === 'true',
    'Default speed pattern',
  )
  check(
    find('#practice-intro') && control('Play').textContent === 'Play',
    'Missing instructions or Play label',
  )
  await click('Variable')
  check(
    control('Variable').getAttribute('aria-pressed') === 'true',
    'Variable selection',
  )
  await click('Constant')
  await click('Start practice')
  check(status() === 'Running', 'Start practice did not start movement')
  check(!find('#practice-intro'), 'Instructions stayed visible during movement')
  const issues = new Set()
  // Reproduce a slider drag by delivering one change per display frame.
  const start = performance.now()
  let speed = 1
  while (performance.now() - start < 1250) {
    speed = speed === 1 ? 1.25 : 1
    await change('Speed', speed)
  }
  if (timer() === '00:00') issues.add('Slider edits lost practice time')
  await until(() => timer() !== '00:00', 'Timer did not start')
  await click('Pause')
  check(!find('#practice-intro'), 'Instructions returned on pause')
  const point = () => find('.field circle').getBoundingClientRect().toJSON()
  const before = JSON.stringify(point())
  check(control('Reset').innerText.trim() === 'Reset', 'Missing Reset label')
  check(
    control('Hide options').innerText.trim() === 'Hide options',
    'Missing Hide options label',
  )
  await click('Hide options')
  check(
    control('Show options').innerText.trim() === 'Show options',
    'Missing Show options label',
  )
  check(JSON.stringify(point()) === before, 'Hide moved the target')
  await click('Show options')
  await click('Resume')
  check(timer() !== '00:00', 'Resume reset the clock')
  await click('Stop')
  await click('Reset')
  check(timer() === '00:00', 'Reset did not clear the timer')
  check(!find('#practice-intro'), 'Instructions returned after reset')
  log('PASS Instructions, practice, pause, hide, resume and reset')
  check(
    control('Record video').textContent.trim() === 'Record video',
    'Missing recording setup label',
  )
  let allow
  camera.waitForPermission = new Promise((resolve) => {
    allow = resolve
  })
  await click('Record video')
  await click('Cancel camera request')
  allow()
  await until(
    () => !camera.stream.active,
    'Cancelled permission left a stream running',
  )
  camera.waitForPermission = null
  camera.denied = true
  await click('Record video')
  await until(() => find('[role=alert]'), 'Missing camera error')
  camera.denied = false
  await click('Record video')
  await until(() => status() === 'Ready to record', 'Camera not ready')
  check(!control('3-second countdown').checked, 'Countdown default')
  check(
    control('Record').textContent.trim() === 'Record' && !control('Play'),
    'Record must replace Play when the camera is ready',
  )
  const requests = camera.requests
  await click('3-second countdown')
  await click('Record')
  check(
    status() === 'Recording in 3 seconds' && timer() === '00:00',
    'Countdown started the clock',
  )
  await click('Cancel countdown')
  check(status() === 'Ready to record', 'Countdown did not cancel')
  log('PASS Camera denial, retry and countdown cancellation')

  const paths = all('.shapes button').map((b) => b.getAttribute('aria-label'))
  for (const [width, height] of [
    [940, 680],
    [1280, 800],
    [320, 640],
    [390, 844],
  ]) {
    frame.width = width
    frame.height = height
    await tick()
    for (const path of paths) {
      await click(path)
      const doc = win.document.documentElement
      if (doc.scrollWidth > doc.clientWidth + 1) issues.add(width + ' overflow')
      const boxes = all('button,input')
        .filter((el) => el.getClientRects().length)
        .map((el) => [
          el.getAttribute('aria-label') || el.parentElement.innerText,
          el.getBoundingClientRect(),
        ])
      for (const [i, [name, r]] of boxes.entries()) {
        for (const [other, b] of boxes.slice(i + 1)) {
          if (
            Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 &&
            Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1
          )
            issues.add(width + ' ' + name + ' overlaps ' + other)
        }
      }
    }
  }
  log('Checked all paths at four screen sizes')
  await click('Full circle')
  await click('Record')
  await until(() => status() === 'Recording', 'Countdown did not finish')
  await until(() => timer() === '00:01', 'Recording did not advance')
  check(
    control('Stop recording').textContent.trim() === 'Stop recording',
    'Missing stop recording label',
  )
  await click('Figure eight')
  await change('Speed', 1.5)
  await change('Target size', 48)
  await change('Movement range', 80)
  await change('Duration', 15)
  check(
    timer() === '00:15' && status() === 'Recording',
    'Live configuration interrupted recording',
  )
  await click('Pause')
  await click('Horizontal')
  await change('Duration', 0)
  check(
    status() === 'Recording paused' && timer() !== '00:00',
    'Paused edit reset the take',
  )
  await click('Resume')
  await until(() => timer() === '00:02', 'Resume did not advance')
  await click('Stop')
  await until(
    () => find('.player video')?.readyState >= 2,
    'Replay unavailable',
  )
  const video = find('.player video')
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext('2d')
  ctx.drawImage(video, 0, 0)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  let yellow = 0
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i] > 210 && pixels[i + 1] > 170 && pixels[i + 2] < 140) yellow++
  check(yellow > 100, 'Missing target in the encoded video')
  check(
    video.duration > 1.7 && video.duration < 3.5,
    'Unexpected video duration ' + video.duration,
  )
  check(video.playbackRate === 1 && video.muted, 'Replay defaults')
  check(
    find('a[download]').href === video.src,
    'Download does not match replay',
  )
  await click('0.5×')
  await click('Play video')
  await until(() => video.currentTime > 0.15, 'Replay did not play')
  await click('Pause video')
  check(video.playbackRate === 0.5 && video.paused, 'Slow motion pause')
  await click('Play video')
  check(video.currentTime >= 0.15, 'Replay restarted')
  log('PASS Live and paused edits, replay, slow motion and download link')
  await click('Record next take')
  await click('Cancel countdown')
  await click('3-second countdown')
  await change('Duration', 5)
  await click('Record')
  await until(
    () => find('.player video')?.readyState >= 2,
    'Timed take failed',
    8000,
  )
  check(
    camera.requests === requests && camera.stream.active,
    'Camera reopened between takes',
  )
  check(control('Recording')?.options.length === 2, 'Unexpected take count')
  const selector = control('Recording')
  selector.focus()
  selector.value = '0'
  selector.dispatchEvent(new win.Event('change', { bubbles: true }))
  await until(
    () => find('.player video').src === video.src,
    'Could not select the first take',
  )
  await tick()
  if (win.document.activeElement !== control('Recording'))
    issues.add('Take selector lost focus')
  // Simulate the iPhone share menu for the final synthetic take only.
  // Never invoke the system share menu or save a file during a test.
  let sharedFile
  Object.defineProperties(win.navigator, {
    userAgent: { value: 'iPhone' },
    canShare: { value: ({ files }) => files.length === 1 },
    share: {
      value: async ({ files }) => {
        if (sharedFile) throw new Error('Share unavailable')
        sharedFile = files[0]
        throw new win.DOMException('Cancelled', 'AbortError')
      },
    },
  })
  await click('Record next take')
  await until(() => timer() === '00:04', 'Third take did not start')
  await click('Pause')
  await click('Stop')
  await until(
    () => control('Recording')?.options.length === 3,
    'Stopping a paused take lost the clip',
  )
  const save = find('a[download]')
  check(
    save.textContent.trim() === 'Save video' && all('a[download]').length === 1,
    'Expected one Save video action',
  )
  if (save.download.endsWith('.mp4')) {
    check(
      find('#save-hint')?.textContent.includes('Photos'),
      'Missing Photos instructions',
    )
    save.click()
    await tick()
    const encoded = await (await win.fetch(save.href)).blob()
    check(
      sharedFile.name === save.download &&
        sharedFile.size === encoded.size &&
        sharedFile.type === 'video/mp4',
      'Wrong file for Photos',
    )
    check(
      find('#save-hint').textContent.includes('Photos'),
      'Cancellation changed save behavior',
    )
    save.click()
    await until(
      () => find('#save-hint').textContent.includes('again'),
      'Missing download fallback',
    )
    log('PASS Simulated Photos handoff, cancellation and file fallback')
  }
  await click('Discard')
  await click('Keep take')
  check(control('Recording').options.length === 3, 'Keep discarded a take')
  await click('Turn camera off')
  check(!camera.stream.active, 'Camera still active')
  log('PASS Timed stop, take history and camera release')
  await click('Practice')
  check(
    win.document.activeElement === control('Play'),
    'Focus did not return to Play',
  )
  await click('Record video')
  await until(() => status() === 'Ready to record', 'Failed to restart camera')
  const track = camera.stream.getVideoTracks()[0]
  track.stop()
  track.dispatchEvent(new win.Event('ended'))
  await until(
    () => control('Record video') && find('[role=alert]'),
    'Camera loss did not recover',
  )
  log('PASS Camera disconnect')
  check(!issues.size, [...issues].join(', '))
}
