import {redis} from '@devvit/web/server'
import {
  animationMaxChars,
  limits,
  type UploadPartReq,
  type UploadReq,
} from '../shared/api.ts'
import {ApiError} from './http.ts'
import {key} from './store/keys.ts'

const idPattern = /^[0-9a-f-]{36}$/

// Fixed slots per draft bound temporary storage even across interrupted retries.
// Tag each part so simultaneous uploads cannot mix files.
export async function storeUploadPart(
  postId: string,
  part: Partial<UploadPartReq>,
  maxChars: number,
): Promise<void> {
  const {index, data, transferId} = part
  if (
    typeof transferId !== 'string' ||
    !idPattern.test(transferId) ||
    typeof index !== 'number' ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= limits.maxUploadParts ||
    typeof data !== 'string' ||
    !data.length ||
    data.length > limits.uploadPartChars ||
    index * limits.uploadPartChars + data.length > maxChars ||
    !/^[A-Za-z0-9+/=]+$/.test(data)
  )
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid upload part.')
  await redis.set(key.uploadPart(postId, index), transferId + data, {
    expiration: new Date(Date.now() + 5 * 60_000),
  })
}

export async function assembleUpload(
  postId: string,
  body: Partial<UploadReq>,
  maxChars: number,
): Promise<void> {
  if (body.transfer === undefined) return
  const {parts, transferId, animationChars = 0} = body.transfer ?? {}
  if (
    !Number.isInteger(parts) ||
    parts < 1 ||
    parts > limits.maxUploadParts ||
    typeof transferId !== 'string' ||
    !idPattern.test(transferId) ||
    body.romBase64 !== '' ||
    (body.patch && body.patch.base64 !== '') ||
    !Number.isSafeInteger(animationChars) ||
    animationChars < 0 ||
    animationChars > animationMaxChars ||
    (body.animation
      ? body.animation.base64 !== '' || !animationChars
      : animationChars !== 0)
  )
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid upload transfer.')
  const pieces: string[] = []
  let length = 0
  for (let i = 0; i < parts; i++) {
    const value = await redis.get(key.uploadPart(postId, i))
    if (!value?.startsWith(transferId))
      throw new ApiError(
        409,
        'BAD_REQUEST',
        'This upload was interrupted. Please submit the files again.',
      )
    const data = value.slice(transferId.length)
    length += data.length
    if (length > maxChars)
      throw new ApiError(413, 'BAD_REQUEST', 'Upload is too large.')
    pieces.push(data)
  }
  const files = pieces.join('')
  const romChars = 4 * Math.ceil((body.sizeBytes ?? 0) / 3)
  const animationStart = files.length - animationChars
  if (animationStart < romChars || (!body.patch && animationStart !== romChars))
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid upload length.')
  body.romBase64 = files.slice(0, romChars)
  if (body.patch) body.patch.base64 = files.slice(romChars, animationStart)
  if (body.animation) body.animation.base64 = files.slice(animationStart)
}
