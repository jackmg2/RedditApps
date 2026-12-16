import {el} from './dom.ts'

/** Covers never play sound, even when the MP4 contains an audio track. */
export function coverVideo(
  src: string,
  className: string,
  label: string,
  poster?: string,
): HTMLVideoElement {
  const video = el('video', {
    class: className,
    'aria-label': label,
    muted: true,
    autoplay: true,
    loop: true,
    playsinline: true,
    preload: 'auto',
    poster,
  })
  video.muted = true
  video.src = src
  return video
}
