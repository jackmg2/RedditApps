import {apiPath} from '../shared/api.ts'
import {api} from './lib/api.ts'
import {base64ToBytes} from './lib/base64.ts'
import {coverVideo} from './lib/cover.ts'
import {el} from './lib/dom.ts'

const mp4Prefix = 'data:video/mp4;base64,'

/** Keep the still and game controls usable while the inline view loads or resumes. */
export function animateCover(
  postId: string,
  still: HTMLImageElement,
): () => void {
  const action = el('button', {
    type: 'button',
    class: 'cover-action',
    hidden: true,
  })
  const frame = el('div', {class: 'cover-frame'})
  still.replaceWith(frame)
  frame.append(still, action)
  const controller = new AbortController()
  const {signal} = controller
  let video: HTMLVideoElement | undefined
  let blobUrl: string | undefined

  function offer(label: string, run: () => void): void {
    action.textContent = label
    action.onclick = run
    action.hidden = false
  }

  function releaseVideo(): void {
    video?.pause()
    video = undefined
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    blobUrl = undefined
  }

  function retry(): void {
    video?.replaceWith(still)
    releaseVideo()
    offer('Retry preview', () => void load())
  }

  function play(): void {
    const clip = video
    if (!clip?.paused || clip.error || document.hidden || !clip.isConnected)
      return
    clip.muted = true
    void clip.play().catch(() => {
      if (clip === video && clip.paused && !clip.error)
        offer('Play preview', play)
    })
  }

  function showVideo(src: string): void {
    const clip = coverVideo(src, 'cover', still.alt, still.src)
    video = clip
    clip.onplaying = () => {
      action.hidden = true
    }
    clip.onpause = () => {
      if (video === clip && !clip.error) offer('Play preview', play)
    }
    clip.onerror = () => {
      if (video !== clip) return
      // Some webviews can load the same MP4 as a Blob but reject a video data URL.
      if (blobUrl) return retry()
      const bytes = base64ToBytes(src.slice(mp4Prefix.length))
      blobUrl = URL.createObjectURL(new Blob([bytes], {type: 'video/mp4'}))
      clip.src = blobUrl
      play()
    }
    still.replaceWith(clip)
    play()
  }

  async function load(): Promise<void> {
    action.hidden = true
    const rsp = await api<string>('GET', apiPath.animation(postId))
    if (signal.aborted || !still.isConnected) return
    if (!rsp.ok || typeof rsp.data !== 'string') return retry()
    if (rsp.data.startsWith(mp4Prefix)) showVideo(rsp.data)
    else if (rsp.data.startsWith('data:image/gif;base64,')) {
      const gif = el('img', {class: 'cover', alt: still.alt})
      gif.onload = () => still.replaceWith(gif)
      gif.onerror = retry
      gif.src = rsp.data
    } else retry()
  }

  // The post can be hidden behind the upload dialog when the MP4 first arrives.
  document.addEventListener('visibilitychange', play, {signal})
  window.addEventListener('focus', play, {signal})
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) play()
  })
  observer.observe(frame)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches)
    offer('Play preview', () => void load())
  else void load()

  return () => {
    controller.abort()
    observer.disconnect()
    releaseVideo()
  }
}
