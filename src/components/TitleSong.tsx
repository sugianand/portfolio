import { useEffect, useRef, useState } from 'react'
import { ENDED, loadYouTube, PLAYING, SONG, type Player } from '../lib/song'
import { emit } from '../lib/store'

/**
 * The song after the opening film, in YouTube's own player. It gets ready out of sight while
 * the film plays, appears as the name lands, and stays through the whole site until the song
 * ends or the visitor stops it.
 */
export function TitleSong({ play, onEnd }: { play: boolean; onEnd: () => void }) {
  const slotRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<Player>(undefined)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let disposed = false
    // YouTube swaps the element it is given for its iframe, so hand it one React doesn't own.
    const mount = document.createElement('div')
    slotRef.current!.append(mount)
    loadYouTube().then((yt) => {
      if (disposed) return
      playerRef.current = new yt.Player(mount, {
        host: 'https://www.youtube-nocookie.com',
        videoId: SONG.id,
        width: '100%',
        height: '100%',
        playerVars: { start: SONG.from, playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: () => setReady(true),
          onStateChange: ({ data }) => {
            if (data === PLAYING) emit('song-playing')
            if (data === ENDED) onEnd()
          },
          onError: onEnd,
        },
      })
    }, onEnd)
    return () => {
      disposed = true
      try {
        playerRef.current?.destroy()
      } catch {
        /* it never finished loading */
      }
      playerRef.current = undefined
      mount.remove()
    }
  }, [onEnd])

  useEffect(() => {
    if (!play) return
    // A song that turns up long after the title would only startle.
    if (!ready) {
      const late = window.setTimeout(onEnd, 5000)
      return () => window.clearTimeout(late)
    }
    playerRef.current?.unMute()
    playerRef.current?.setVolume(70)
    playerRef.current?.playVideo()
  }, [play, ready, onEnd])

  return (
    <aside className={`song${play && ready ? ' is-on' : ''}`} aria-label="Title music" inert={!(play && ready)}>
      <div className="song-video" ref={slotRef} />
      <div className="song-bar">
        <span>{SONG.credit}</span>
        <button type="button" onClick={onEnd}>Stop music</button>
      </div>
    </aside>
  )
}
