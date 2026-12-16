import {animationMaxChars, type CoverAnimation, limits} from '../shared/api.ts'
import {ApiError, decodeBase64Strict} from './http.ts'

function invalidAnimation(): never {
  throw new ApiError(
    400,
    'BAD_REQUEST',
    'Choose a valid GIF or MP4 video up to 3 MB, or remove the cover.',
  )
}

function paletteBytes(flags: number): number {
  return flags & 0x80 ? 3 * (2 << (flags & 7)) : 0
}

/** Walk the colour tables, extensions and image data through the GIF trailer. */
function isGif(bytes: Buffer): boolean {
  if (bytes.length < 14 || !/^GIF8[79]a$/.test(bytes.toString('latin1', 0, 6)))
    return false
  const width = bytes.readUInt16LE(6)
  const height = bytes.readUInt16LE(8)
  let offset = 13 + paletteBytes(bytes[10] ?? 0)
  let hasFrame = false
  while (offset < bytes.length) {
    const block = bytes[offset++]
    if (block === 0x3b) return hasFrame && offset === bytes.length
    if (block === 0x21)
      offset++ // Extension label
    else if (block === 0x2c) {
      if (offset + 9 > bytes.length) return false
      const w = bytes.readUInt16LE(offset + 4)
      const h = bytes.readUInt16LE(offset + 6)
      if (
        !w ||
        !h ||
        bytes.readUInt16LE(offset) + w > width ||
        bytes.readUInt16LE(offset + 2) + h > height
      )
        return false
      offset += 9 + paletteBytes(bytes[offset + 8] ?? 0)
      const codeSize = bytes[offset++] ?? 0
      if (codeSize < 2 || codeSize > 8 || !bytes[offset]) return false
      hasFrame = true
    } else return false
    // Both extensions and LZW image data are zero-terminated sub-blocks.
    while (bytes[offset]) offset += 1 + (bytes[offset] ?? 0)
    offset++
  }
  return false
}

/** Only descend into the MP4 container boxes needed to identify a video track. */
function* boxes(bytes: Buffer) {
  for (let offset = 0; offset < bytes.length; ) {
    if (offset + 8 > bytes.length) invalidAnimation()
    let size = bytes.readUInt32BE(offset)
    const type = bytes.toString('latin1', offset + 4, offset + 8)
    const header = size === 1 ? 16 : 8
    if (size === 1) {
      if (offset + header > bytes.length) invalidAnimation()
      size = Number(bytes.readBigUInt64BE(offset + 8))
    } else if (size === 0) size = bytes.length - offset
    if (size < header || offset + size > bytes.length) invalidAnimation()
    yield {type, data: bytes.subarray(offset + header, offset + size)}
    offset += size
  }
}

function hasVideoTrack(bytes: Buffer): boolean {
  for (const track of boxes(bytes)) {
    if (track.type !== 'trak') continue
    for (const media of boxes(track.data)) {
      if (media.type !== 'mdia') continue
      for (const box of boxes(media.data))
        if (
          box.type === 'hdlr' &&
          box.data.toString('latin1', 8, 12) === 'vide'
        )
          return true
    }
  }
  return false
}

function isMp4(bytes: Buffer): boolean {
  let mp4 = false
  let video = false
  let pixels = false
  for (const {type, data} of boxes(bytes)) {
    if (type === 'ftyp' && data.length >= 8) {
      for (let i = 0; i + 4 <= data.length; i += 4)
        if (
          i !== 4 &&
          /^(iso[m0-9]|mp4[12]|avc1|M4V |dash)$/.test(
            data.toString('latin1', i, i + 4),
          )
        )
          mp4 = true
    } else if (type === 'moov') video = hasVideoTrack(data)
    else if (type === 'mdat' && data.length) pixels = true
  }
  return mp4 && video && pixels
}

export function readAnimation(
  value: CoverAnimation | undefined,
): string | undefined {
  if (value === undefined) return
  if (
    !value ||
    typeof value.base64 !== 'string' ||
    value.base64.length > animationMaxChars
  )
    invalidAnimation()
  const bytes = decodeBase64Strict(value.base64)
  if (!bytes || bytes.length > limits.animationMaxBytes) invalidAnimation()
  if (
    (value.type === 'image/gif' && isGif(bytes)) ||
    (value.type === 'video/mp4' && isMp4(bytes))
  )
    return `data:${value.type};base64,${value.base64}`
  invalidAnimation()
}
