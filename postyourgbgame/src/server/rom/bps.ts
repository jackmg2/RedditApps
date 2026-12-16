import {crc32} from 'node:zlib'
import {ApiError} from '../http.ts'

function reject(message: string): never {
  throw new ApiError(422, 'REJECT_PATCH', message)
}

/** BPS1 has a variable-length instruction stream followed by three LE CRC32s. */
export function applyBps(
  source: Buffer,
  patch: Buffer,
  maxBytes: number,
): Buffer {
  const footer = patch.length - 12
  if (footer < 7 || patch.toString('latin1', 0, 4) !== 'BPS1')
    reject('Choose a valid BPS patch (.bps).')
  if (crc32(patch.subarray(0, -4)) !== patch.readUInt32LE(footer + 8))
    reject('The BPS patch checksum is incorrect. Choose an intact patch.')

  let cursor = 4
  function number(): number {
    let value = 0
    // Every supported size, offset and command length fits in 32 bits.
    for (let shift = 1; shift <= 2 ** 28 && cursor < footer; shift *= 128) {
      const byte = patch.readUInt8(cursor++)
      value += (byte & 127) * shift
      if (byte & 128) return value
      value += shift * 128
    }
    return reject('Invalid or truncated BPS number.')
  }

  if (
    number() !== source.length ||
    crc32(source) !== patch.readUInt32LE(footer)
  )
    reject('This patch requires a different original ROM revision.')
  const targetSize = number()
  if (!targetSize || targetSize > maxBytes)
    reject('The patched ROM is empty or exceeds the community ROM size limit.')
  const metadataSize = number()
  cursor += metadataSize
  const target = Buffer.alloc(targetSize)
  let written = 0
  let sourceOffset = 0
  let targetOffset = 0
  while (cursor < footer && written < targetSize) {
    const instruction = number()
    const action = instruction % 4
    const length = Math.floor(instruction / 4) + 1
    if (length > targetSize - written)
      reject('BPS instruction exceeds the output size.')
    switch (action) {
      case 0: // SourceRead at the current output position.
        if (written + length > source.length)
          reject('BPS reads past the original ROM.')
        source.copy(target, written, written, written + length)
        break
      case 1: // TargetRead copies literal bytes from the patch.
        if (cursor + length > footer)
          reject('The BPS patch is missing literal data.')
        patch.copy(target, written, cursor, cursor + length)
        cursor += length
        break
      case 2:
      case 3: {
        const relative = number()
        const offset = Math.floor(relative / 2) * (relative % 2 ? -1 : 1)
        if (action === 2) {
          sourceOffset += offset
          if (sourceOffset < 0 || sourceOffset + length > source.length)
            reject('BPS copy is outside the original ROM.')
          source.copy(target, written, sourceOffset, sourceOffset + length)
          sourceOffset += length
        } else {
          targetOffset += offset
          if (targetOffset < 0 || targetOffset >= written)
            reject('BPS copy refers to output that has not been written.')
          // Overlapping copies may read bytes produced by this same instruction.
          for (let i = 0; i < length; i++)
            target[written + i] = target.readUInt8(targetOffset++)
        }
        break
      }
    }
    written += length
  }
  if (
    cursor !== footer ||
    written !== targetSize ||
    crc32(target) !== patch.readUInt32LE(footer + 4)
  )
    reject('The BPS patch did not produce its expected game.')
  if (target.equals(source)) reject('The patch must change the original ROM.')
  return target
}
