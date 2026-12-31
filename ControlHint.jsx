import React, { useEffect, useRef } from 'react'

const tips = {
  Reset: 'Return the target and timer to the start.',
  'Hide options': 'Hide the path controls and sliders.',
  'Show options': 'Show the path controls and sliders.',
  '3-second countdown': 'Start each recording after a 3-second countdown.',
  'Turn camera on': 'Turn on the camera to record video without audio.',
  'Preview opacity':
    'Change how visible the camera preview is. This setting does not affect the recording.',
  'Replay position': 'Move to another part of the video.',
  Constant: 'The target moves at one speed.',
  Variable: 'The target gradually speeds up and slows down.',
  Speed: 'Adjust how fast the target moves.',
  'Movement range': 'Adjust how far the target travels.',
  'Target size': 'Set the target diameter in pixels.',
  Duration:
    'Set the time remaining. Move the slider fully left for unlimited practice.',
}

// Look along the same column for a gap, including space outside the group.
function placeHint(hint, control) {
  const area = control.closest('label') ?? control
  const anchor = area.getBoundingClientRect()
  const column = control.closest('aside, nav, .transport')
  const columnWidth = column?.getBoundingClientRect().width
  hint.style.maxWidth =
    Math.min(
      216,
      columnWidth || 216,
      document.documentElement.clientWidth - 16,
    ) + 'px'
  const { width, height } = hint.getBoundingClientRect()
  const left = Math.max(
    8,
    Math.min(
      anchor.left + (anchor.width - width) / 2,
      document.documentElement.clientWidth - width - 8,
    ),
  )
  const obstacles = [
    ...document.querySelectorAll(
      'button, label, h1, h2, .time, dialog[open] p, .field circle, #practice-instructions',
    ),
  ]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width && r.right + 6 > left && r.left - 6 < left + width)
  const candidates = obstacles.flatMap((r) => [
    r.top - height - 8,
    r.bottom + 8,
  ])
  const distance = (top) =>
    Math.abs(top + height / 2 - anchor.top - anchor.height / 2)
  const top = candidates
    .filter((y) => y >= 6 && y + height <= window.innerHeight - 6)
    .sort((a, b) => distance(a) - distance(b))
    .find((y) =>
      obstacles.every((r) => y + height + 6 <= r.top || y >= r.bottom + 6),
    )
  if (top === undefined) return false
  hint.style.left = left + 'px'
  hint.style.top = top + 'px'
  return true
}

export function ControlHint({ recordingHint }) {
  const ref = useRef(null)
  useEffect(() => {
    const hint = ref.current
    let owner, timer, dismissal, automatic
    function close() {
      clearTimeout(timer)
      clearTimeout(dismissal)
      clearTimeout(automatic)
      automatic = undefined
      owner = null
      hint.hidePopover?.()
      hint.hidden = true
    }
    function show(control) {
      if (control !== owner || !control.isConnected) return
      const label =
        control.getAttribute('aria-label') || control.textContent.trim()
      hint.textContent =
        control.type === 'checkbox' && !label
          ? control.checked
            ? 'Hide path'
            : 'Show path'
          : (control.getAttribute('aria-description') ?? tips[label] ?? label)
      hint.hidden = false
      hint.showPopover?.()
      if (!placeHint(hint, control)) close()
    }
    function enter(e) {
      if (e.pointerType === 'touch' || e.buttons) return
      if (e.target === hint || owner?.contains(e.target)) {
        clearTimeout(automatic)
        automatic = undefined
        clearTimeout(dismissal)
        return
      }
      const control = e.target.closest('button,input')
      if (control?.closest('#practice-intro')) return
      // Camera and Play can change icons under a stationary pointer.
      if (
        automatic &&
        owner &&
        e.type === 'pointerover' &&
        control?.matches('.transport .play, .camera-button')
      )
        return
      if (
        !control ||
        (e.type === 'focusin' && !control.matches(':focus-visible'))
      )
        return
      close()
      owner = control
      if (e.type === 'focusin') show(control)
      else timer = setTimeout(() => show(control), 350)
    }
    function leave(e) {
      if (!owner || (!owner.contains(e.target) && e.target !== hint)) return
      if (owner.contains(e.relatedTarget) || e.relatedTarget === hint) return
      clearTimeout(timer)
      if (hint.hidden) close()
      else dismissal = setTimeout(close, 350)
    }
    function escape(e) {
      if (e.key === 'Escape' && owner) {
        e.preventDefault()
        e.stopPropagation()
        close()
      }
    }
    const events = [
      ['pointerover', enter],
      ['pointerout', leave],
      ['focusin', enter],
      ['focusout', close],
      ['pointerdown', close],
      ['keydown', escape],
      ['scroll', close],
      ['fullscreenchange', close],
    ]
    for (const [type, fn] of events) document.addEventListener(type, fn, true)
    window.addEventListener('resize', close)
    if (recordingHint && !document.querySelector('dialog[open]')) {
      owner = document.querySelector('.transport button[aria-description]')
      if (owner) {
        show(owner)
        automatic = setTimeout(close, 4000)
      }
    }
    return () => {
      close()
      for (const [type, fn] of events)
        document.removeEventListener(type, fn, true)
      window.removeEventListener('resize', close)
    }
  }, [recordingHint])
  return (
    <div
      ref={ref}
      className="control-hint"
      role="tooltip"
      popover="manual"
      hidden
    />
  )
}
