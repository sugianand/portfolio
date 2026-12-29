import { useEffect, useRef, useState } from 'react'
import type { Demo } from '../lib/demos'

const autoplayOk = () => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  return !connection?.saveData && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const clock = (s: number) => `0:${String(Math.max(0, Math.ceil(s))).padStart(2, '0')}`

/** A video thumbnail that plays itself while on screen, with a pause button and a progress line. */
export function DemoVideo({ src, url, label, seconds }: Demo) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const barRef = useRef<HTMLElement>(null)
  // Whether the visitor wants it playing. Scrolling away pauses it without changing this.
  const wanted = useRef(autoplayOk())
  const [playing, setPlaying] = useState(false)
  const [left, setLeft] = useState(seconds)

  useEffect(() => {
    const video = videoRef.current!
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.5) {
        if (wanted.current) video.play().catch(() => undefined)
      } else video.pause()
    }, { threshold: [0, 0.5] })
    watch.observe(video)
    return () => watch.disconnect()
  }, [])

  const toggle = () => {
    const video = videoRef.current!
    wanted.current = video.paused
    if (video.paused) video.play().catch(() => undefined)
    else video.pause()
  }

  const onTime = () => {
    const { currentTime, duration } = videoRef.current!
    if (!duration) return
    if (barRef.current) barRef.current.style.transform = `scaleX(${currentTime / duration})`
    setLeft(Math.ceil(duration - currentTime))
  }

  return (
    <div className="pv demo-video">
      <div className="pv-bar">
        <span className="lights" aria-hidden="true"><i /><i /><i /></span>
        <span className="pv-url mono" aria-hidden="true">{url}</span>
        <button type="button" className="demo-toggle" onClick={toggle} aria-label={`${playing ? 'Pause' : 'Play'} the demo`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.500z' : 'M8 5v14l11-7z'} /></svg>
          <span aria-hidden="true">{clock(left)}</span>
        </button>
      </div>
      <div className="demo-frame">
        <video
          ref={videoRef}
          src={`${src}.mp4`}
          poster={`${src}.webp`}
          width={1280}
          height={720}
          muted
          loop
          playsInline
          preload="none"
          aria-label={label}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={onTime}
        />
        <i className="demo-progress" aria-hidden="true" ref={barRef} />
      </div>
    </div>
  )
}
