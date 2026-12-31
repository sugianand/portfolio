/** The song that takes over from the opening film: Zee Tamil's own upload, streamed by YouTube. */
export const SONG = { id: 'M9BkM1etBHw', from: 16, credit: 'Zee Tamil on YouTube' }

type PlayerEvent = { data: number; target: Player }
export type Player = { playVideo(): void; unMute(): void; setVolume(v: number): void; destroy(): void }
type YouTube = {
  Player: new (el: HTMLElement, options: {
    host: string
    videoId: string
    width: string
    height: string
    playerVars: Record<string, string | number>
    events: { onReady(e: PlayerEvent): void; onStateChange(e: PlayerEvent): void; onError(e: PlayerEvent): void }
  }) => Player
}
declare global {
  interface Window {
    YT?: YouTube
    onYouTubeIframeAPIReady?: () => void
  }
}

export const ENDED = 0
export const PLAYING = 1

let api: Promise<YouTube> | undefined
/** YouTube's player code, fetched only once a visitor has the sound on. */
export const loadYouTube = () =>
  (api ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      api = undefined
      reject(new Error('YouTube is unavailable'))
    }
    document.head.append(script)
  }))
