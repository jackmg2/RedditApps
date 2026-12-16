import {type CoverAnimation, limits} from '../../shared/api.ts'
import {
  applyColourMode,
  type ColourMode,
  runsInCgbMode,
} from '../../shared/rom.ts'
import {bytesToBase64} from '../lib/base64.ts'
import {coverVideo} from '../lib/cover.ts'
import {clear, el} from '../lib/dom.ts'
import {audioFrames} from '../player/audio.ts'
import {
  Emulator,
  loadCore,
  screenHeight,
  screenWidth,
  ticksPerFrame,
} from '../player/emulator.ts'
import {paletteAt} from '../player/palettes.ts'

const coverSourceMaxBytes = 10 * 1024 * 1024

export type ChosenCover = {coverDataUrl: string; animation?: CoverAnimation}

/** Preserve the aspect ratio while fitting a still frame in the splash response. */
function thumbnail(source: HTMLImageElement | HTMLVideoElement): string {
  const width =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth
  const height =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source.naturalHeight
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx || !width || !height) throw new Error()
  let scale = Math.min(
    1,
    limits.coverMaxWidth / width,
    limits.coverMaxHeight / height,
  )
  do {
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    const cover = canvas.toDataURL('image/png')
    if (!cover.startsWith('data:image/png;base64,')) throw new Error()
    if (cover.length <= limits.coverMaxChars) return cover
    scale *= 0.75
  } while (canvas.width > 1 || canvas.height > 1)
  throw new Error()
}

function firstFrame(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(reject, 15000)
    video.onloadeddata = () => {
      clearTimeout(timer)
      resolve()
    }
    video.onerror = () => {
      clearTimeout(timer)
      reject()
    }
  })
}

async function prepareCover(file: File): Promise<{
  selection: ChosenCover
  preview: HTMLImageElement | HTMLVideoElement
}> {
  const type =
    file.type.toLowerCase() || file.name.split('.').pop()?.toLowerCase()
  const animationType =
    type === 'video/mp4' || type === 'mp4'
      ? 'video/mp4'
      : type === 'image/gif' || type === 'gif'
        ? 'image/gif'
        : undefined
  if (!animationType && !/^(image\/)?(png|jpe?g|webp)$/.test(type ?? ''))
    throw new Error('Choose a PNG, JPEG, WebP, GIF or MP4 file.')
  if (animationType && file.size > limits.animationMaxBytes)
    throw new Error('Choose a GIF or MP4 of 3 MB or less.')
  if (file.size > coverSourceMaxBytes)
    throw new Error('Choose an image of 10 MB or less.')

  const alt = 'Post cover preview'
  try {
    const animation: CoverAnimation | undefined = animationType
      ? {
          type: animationType,
          base64: bytesToBase64(new Uint8Array(await file.arrayBuffer())),
        }
      : undefined
    const url = animation
      ? `data:${animation.type};base64,${animation.base64}`
      : URL.createObjectURL(file)
    if (animation?.type === 'video/mp4') {
      const preview = coverVideo(url, 'cover-preview', alt)
      await firstFrame(preview)
      return {selection: {coverDataUrl: thumbnail(preview), animation}, preview}
    }
    try {
      const preview = el('img', {class: 'cover-preview', alt, src: url})
      await preview.decode()
      const coverDataUrl = thumbnail(preview)
      if (!animation) preview.src = coverDataUrl
      return {selection: {coverDataUrl, animation}, preview}
    } finally {
      if (!animation) URL.revokeObjectURL(url)
    }
  } catch {
    throw new Error(
      animationType === 'video/mp4'
        ? 'Could not play this MP4. Try an H.264 video or remove the cover.'
        : 'Could not read this picture. Choose another image or remove it to continue.',
    )
  }
}

export function createCoverPicker() {
  let selected: ChosenCover | undefined
  const input = el('input', {
    type: 'file',
    accept:
      'image/png,image/jpeg,image/webp,image/gif,video/mp4,.png,.jpg,.jpeg,.webp,.gif,.mp4',
  })
  const preview = el('div')
  const status = el('div', {role: 'status'})
  const remove = el('button', {type: 'button', hidden: true}, 'Remove cover')
  const element = el(
    'div',
    {class: 'cover-picker'},
    el(
      'label',
      {},
      'Post cover (optional)',
      el(
        'span',
        {class: 'muted small'},
        'PNG, JPEG or WebP up to 10 MB. GIF or MP4 up to 3 MB.',
      ),
      input,
    ),
    status,
    preview,
    remove,
  )
  function reset(): void {
    selected = undefined
    clear(preview)
    remove.hidden = !input.files?.length
    input.setCustomValidity('')
    clear(status)
  }
  remove.addEventListener('click', () => {
    input.value = ''
    reset()
    input.focus()
  })
  input.addEventListener('change', () => {
    reset()
    const file = input.files?.[0]
    if (!file) return
    const busy = 'Preparing cover preview…'
    status.textContent = busy
    input.setCustomValidity(busy)
    void prepareCover(file)
      .then(cover => {
        if (input.files?.[0] !== file) return
        selected = cover.selection
        preview.append(cover.preview)
        input.setCustomValidity('')
        clear(status)
        if (selected.animation?.type === 'video/mp4')
          status.append(
            el(
              'p',
              {class: 'muted small'},
              'The video loops muted. The original file is shared, so remove any private audio before uploading.',
            ),
          )
      })
      .catch((err: Error) => {
        if (input.files?.[0] !== file) return
        input.setCustomValidity(err.message)
        status.replaceChildren(el('p', {class: 'error'}, err.message))
      })
  })
  return {element, selected: () => selected}
}

/** True when every pixel has the same colour (blank / fade screens). */
function isFlat(rgba: Uint8Array): boolean {
  for (let i = 4; i < rgba.length; i += 4)
    if (
      rgba[i] !== rgba[0] ||
      rgba[i + 1] !== rgba[1] ||
      rgba[i + 2] !== rgba[2]
    )
      return false
  return true
}

/**
 * Runs the ROM headless for a few seconds of game time and returns a PNG data
 * URL of the first non-blank frame, for the post's cover thumbnail. Returns
 * undefined on any failure; the splash then shows a placeholder.
 */
export async function captureCover(
  rom: Uint8Array,
  mode: ColourMode,
  cgbFlag: number,
): Promise<string | undefined> {
  try {
    const core = await loadCore()
    const emu = new Emulator(
      core,
      applyColourMode(rom, mode),
      44100,
      audioFrames,
    )
    try {
      if (!runsInCgbMode(cgbFlag, mode)) emu.setDmgPalette(paletteAt(0).shades)
      let frame: Uint8Array | undefined
      // Sample from ~3 s to ~10 s; yield between samples to keep the UI alive.
      for (let f = 180; f <= 600 && !frame; f += 60) {
        emu.runUntil(f * ticksPerFrame)
        const fb = emu.frameBuffer()
        if (!isFlat(fb)) frame = fb.slice()
        await new Promise(resolve => setTimeout(resolve))
      }
      frame ??= emu.frameBuffer().slice()

      const canvas = document.createElement('canvas')
      canvas.width = screenWidth
      canvas.height = screenHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const image = ctx.createImageData(screenWidth, screenHeight)
      image.data.set(frame)
      ctx.putImageData(image, 0, 0)
      return canvas.toDataURL('image/png')
    } finally {
      emu.destroy()
    }
  } catch (err) {
    console.error('cover capture failed;', err)
    return
  }
}
