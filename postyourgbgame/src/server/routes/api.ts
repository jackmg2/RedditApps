import {randomBytes} from 'node:crypto'
import type {IncomingMessage} from 'node:http'
import {crc32} from 'node:zlib'
import {context, reddit, redis} from '@devvit/web/server'
import type {T3} from '@devvit/web/shared'
import {
  animationMaxChars,
  colourModes,
  type GetRomRsp,
  type GetSaveRsp,
  limits,
  maxPatchBytes,
  type OkRsp,
  type PrefixRsp,
  type PutSaveReq,
  type RomMetaRsp,
  type UploadConfigRsp,
  type UploadPartReq,
  type UploadReq,
  type UploadRsp,
  type VerifyReq,
} from '../../shared/api.ts'
import type {ColourMode} from '../../shared/rom.ts'
import {readAnimation} from '../animation.ts'
import {ApiError, decodeBase64Strict, readJson} from '../http.ts'
import {isModerator, resolveUploadPermission} from '../permissions.ts'
import {parseList} from '../rom/blocklist.ts'
import {applyBps} from '../rom/bps.ts'
import {formatLicensee} from '../rom/licensees.ts'
import {hashSet, sha256Hex, validateRom} from '../rom/validate.ts'
import {postUrl} from '../service.ts'
import {getAppSettings} from '../settings.ts'
import {key} from '../store/keys.ts'
import {
  attachPost,
  claimPost,
  countUserRoms,
  type Draft,
  findDuplicate,
  getBlocklist,
  getDraft,
  getRom,
  getRomAnimation,
  getRomBin,
  getRomCover,
  getRomIdForPost,
  getSave,
  getStorage,
  hitRateLimit,
  LibraryFullError,
  newRomId,
  publicMeta,
  putSave,
  type RomRecord,
  releasePost,
  storeRom,
} from '../store/store.ts'
import {assembleUpload, storeUploadPart} from '../uploadParts.ts'
import {refreshWikiPage} from '../wiki.ts'

function requireUser(): string {
  if (!context.userId)
    throw new ApiError(401, 'LOGIN_REQUIRED', 'Log in to do that.')
  return context.userId
}

/** Strips control characters (keeping newlines if asked) and trims. */
export function cleanText(value: unknown, keepNewlines = false): string {
  if (typeof value !== 'string') return ''
  let out = ''
  for (const ch of value) {
    const code = ch.charCodeAt(0)
    if (code >= 0x20 && code !== 0x7f) out += ch
    else if (keepNewlines) out += ch === '\n' ? ch : ''
    else out += ' '
  }
  return out.trim()
}

/** Accepts an empty string or an HTTP(S) URL for the Website button. */
export function cleanSourceUrl(value: unknown): string | undefined {
  const s = cleanText(value)
  if (!s) return ''
  if (s.length > limits.sourceUrlMax) return
  try {
    const url = new URL(s)
    return url.protocol === 'http:' || url.protocol === 'https:' ? s : undefined
  } catch {
    return
  }
}

const pngPrefix = 'data:image/png;base64,'
const pngHeader = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')
function isCoverPng(bytes: Buffer): boolean {
  if (bytes.length < 57 || !bytes.subarray(0, 16).equals(pngHeader))
    return false
  const width = bytes.readUInt32BE(16)
  const height = bytes.readUInt32BE(20)
  if (
    !width ||
    width > limits.coverMaxWidth ||
    !height ||
    height > limits.coverMaxHeight
  )
    return false

  let hasPixels = false
  for (let offset = 8; offset + 12 <= bytes.length; ) {
    const size = bytes.readUInt32BE(offset)
    const end = offset + 8 + size
    if (
      end + 4 > bytes.length ||
      crc32(bytes.subarray(offset + 4, end)) !== bytes.readUInt32BE(end)
    )
      return false
    const type = bytes.toString('latin1', offset + 4, offset + 8)
    if (type === 'IEND')
      return hasPixels && size === 0 && end + 4 === bytes.length
    if (type === 'IDAT' && size > 0) hasPixels = true
    offset = end + 4
  }
  return false
}

function readCover(value: unknown): string | undefined {
  if (value === undefined) return
  if (
    typeof value === 'string' &&
    value.length <= limits.coverMaxChars &&
    value.startsWith(pngPrefix)
  ) {
    const bytes = decodeBase64Strict(value.slice(pngPrefix.length))
    if (bytes && isCoverPng(bytes)) return value
  }
  throw new ApiError(
    400,
    'BAD_REQUEST',
    'The cover image could not be accepted. Choose a different picture or remove it and try again.',
  )
}

/** Requests are scoped to the post whose web view sends them (spec §10). */
function requireThisPost(postId: string): void {
  if (postId !== context.postId)
    throw new ApiError(403, 'FORBIDDEN', 'Wrong post for this request.')
}

async function liveRomForPost(postId: string): Promise<RomRecord> {
  requireThisPost(postId)
  const romId = await getRomIdForPost(postId)
  const rec = romId ? await getRom(romId) : undefined
  if (rec?.status !== 'live')
    throw new ApiError(404, 'UNAVAILABLE', 'This ROM is no longer available.')
  return rec
}

// --- Upload ------------------------------------------------------------------

/**
 * The post's draft, if the current user may upload its ROM now. A post gets
 * one ROM, ever: once uploaded it cannot be replaced, only deleted with the
 * post.
 */
async function draftForUpload(
  postId: string,
): Promise<{draft: Draft; userId: string}> {
  requireThisPost(postId)
  const userId = requireUser()
  if (await getRomIdForPost(postId))
    throw new ApiError(
      409,
      'ROM_LOCKED',
      'This post already has its ROM, and it cannot be changed. To post a different ROM, delete this post and create a new one.',
    )
  const draft = await getDraft(postId)
  if (!draft)
    throw new ApiError(404, 'NOT_FOUND', 'This post is not waiting for a ROM.')
  if (draft.authorId !== userId)
    throw new ApiError(
      403,
      'FORBIDDEN',
      `Only u/${draft.authorName} can upload the ROM for this post.`,
    )
  const perm = await resolveUploadPermission()
  if (!perm.allowed)
    throw new ApiError(403, 'NOT_ALLOWED', perm.refusal ?? 'Not allowed.')
  return {draft, userId}
}

export async function routeUploadConfig(
  postId: string,
): Promise<UploadConfigRsp> {
  const {draft} = await draftForUpload(postId)
  const appSettings = await getAppSettings()
  return {
    title: draft.title,
    description: draft.description,
    requireOriginalRom: appSettings.requireOriginalRom,
    contentWarning: appSettings.contentWarningText,
    maxRomSizeKB: appSettings.maxRomSizeKB,
    subredditName: context.subredditName,
  }
}

function maxUploadChars(maxRomSize: number, protectedUpload: boolean): number {
  const patchChars = protectedUpload
    ? 4 * Math.ceil(maxPatchBytes(maxRomSize) / 3)
    : 0
  return 4 * Math.ceil(maxRomSize / 3) + patchChars + animationMaxChars
}

export async function routeUploadPart(
  postId: string,
  req: IncomingMessage,
): Promise<OkRsp> {
  await draftForUpload(postId)
  const settings = await getAppSettings()
  const part = await readJson<UploadPartReq>(req, limits.uploadPartChars + 1024)
  await storeUploadPart(
    postId,
    part ?? {},
    maxUploadChars(settings.maxRomSizeKB * 1024, settings.requireOriginalRom),
  )
  return {ok: true}
}

export async function routeUpload(
  postId: string,
  req: IncomingMessage,
): Promise<UploadRsp> {
  const {draft, userId} = await draftForUpload(postId)
  const appSettings = await getAppSettings()
  const maxRomSize = appSettings.maxRomSizeKB * 1024
  const maxChars = maxUploadChars(maxRomSize, appSettings.requireOriginalRom)
  const body = await readJson<Partial<UploadReq>>(
    req,
    maxChars + limits.coverMaxChars + 64 * 1024,
  )

  if (body?.attested !== true)
    throw new ApiError(
      400,
      'BAD_REQUEST',
      'Please confirm the content warning first.',
    )
  const sourceUrl = cleanSourceUrl(body.sourceUrl)
  if (sourceUrl === undefined)
    throw new ApiError(
      400,
      'BAD_REQUEST',
      'The website link must start with http:// or https://.',
    )
  const colourMode: ColourMode | undefined = colourModes.find(
    m => m === body.colourMode,
  )
  if (!colourMode) throw new ApiError(400, 'BAD_REQUEST', 'Pick a colour mode.')
  const fileName = cleanText(body.fileName).split(/[\\/]/).pop()
  if (!fileName || fileName.length > 255)
    throw new ApiError(400, 'BAD_REQUEST', 'Missing file name.')
  if (!Number.isSafeInteger(body.sizeBytes) || (body.sizeBytes ?? 0) <= 0)
    throw new ApiError(400, 'BAD_REQUEST', 'Missing ROM size.')
  if (appSettings.requireOriginalRom !== (body.patch !== undefined))
    throw new ApiError(
      400,
      'BAD_REQUEST',
      appSettings.requireOriginalRom
        ? 'This community requires an original ROM and a BPS patch. Reopen the upload form.'
        : 'This community now accepts a single ROM. Reopen the upload form.',
    )
  if (
    body.patch !== undefined &&
    (!body.patch ||
      typeof body.patch.fileName !== 'string' ||
      !/\.bps$/i.test(body.patch.fileName) ||
      typeof body.patch.base64 !== 'string')
  )
    throw new ApiError(422, 'REJECT_PATCH', 'Choose a BPS patch (.bps).')
  if ((body.sizeBytes ?? 0) > maxRomSize)
    throw new ApiError(
      422,
      'REJECT_SIZE',
      'The ROM exceeds the community size limit.',
    )
  await assembleUpload(postId, body, maxChars)
  const bytes = decodeBase64Strict(body.romBase64, body.sizeBytes)
  if (!bytes || typeof body.romBase64 !== 'string')
    throw new ApiError(
      400,
      'BAD_REQUEST',
      'The ROM data is corrupt (length mismatch). Please try again.',
    )
  const cover = readCover(body.coverDataUrl)
  const animation = readAnimation(body.animation)
  if (animation && !cover)
    throw new ApiError(400, 'BAD_REQUEST', 'The cover preview is missing.')

  if ((await countUserRoms(userId)) >= appSettings.maxRomsPerUser)
    throw new ApiError(
      403,
      'QUOTA_USER',
      `You have reached the limit of ${appSettings.maxRomsPerUser} ROMs in this subreddit. Delete an older ROM post first.`,
    )
  const storage = await getStorage()
  if (storage.blocked)
    throw new ApiError(
      507,
      'LIBRARY_FULL',
      'The ROM library is full. Please contact the moderators.',
    )

  const stored = await getBlocklist()
  const validationOptions = {
    fileName,
    maxRomSize,
    blockCommercialRoms: appSettings.blockCommercialRoms,
    blockedTitles: [
      ...parseList(appSettings.extraBlockedTitles),
      ...stored.titles,
    ],
    blockedHashes: hashSet(
      parseList(appSettings.extraBlockedHashes),
      stored.hashes,
    ),
  }
  let playable = bytes
  let original: RomRecord['original']
  if (body.patch) {
    const base = validateRom(bytes, {
      ...validationOptions,
      blockCommercialRoms: false,
    })
    if (!base.ok)
      throw new ApiError(422, base.code, `Original ROM: ${base.message}`)
    const patch = decodeBase64Strict(body.patch.base64)
    if (!patch || patch.length > maxPatchBytes(maxRomSize))
      throw new ApiError(
        422,
        'REJECT_PATCH',
        'The BPS patch is invalid or too large.',
      )
    playable = applyBps(bytes, patch, maxRomSize)
    const split = limits.verificationPartBytes
    original = {
      fileName,
      sha256: base.sha256,
      sizeBytes: bytes.length,
      prefixHash:
        bytes.length > split ? sha256Hex(bytes.subarray(0, split)) : '',
      suffixHash: bytes.length > split ? sha256Hex(bytes.subarray(split)) : '',
    }
  }
  const validation = validateRom(playable, validationOptions)
  if (!validation.ok)
    throw new ApiError(422, validation.code, validation.message)
  const {header, sha256} = validation
  const romBase64 = original ? playable.toString('base64') : body.romBase64

  const duplicateOf = await findDuplicate(sha256)
  if (duplicateOf !== undefined)
    throw new ApiError(
      409,
      'REJECT_DUPLICATE',
      'This ROM has already been posted here.',
      duplicateOf ? {existingPostUrl: postUrl(duplicateOf)} : {},
    )

  const now = Date.now()
  const username = context.username ?? draft.authorName
  const rec: RomRecord = {
    romId: newRomId(sha256),
    title: draft.title,
    description: draft.description,
    sourceUrl,
    uploaderId: userId,
    uploaderName: username,
    postId,
    status: 'pending',
    ...(original ? {original} : {}),
    sizeBytes: playable.length,
    storedBytes:
      romBase64.length + (cover?.length ?? 0) + (animation?.length ?? 0),
    sha256,
    cartType: header.cartType,
    cgbFlag: header.cgbFlag,
    sgbFlag: header.sgbFlag,
    licenseeCode: formatLicensee(header.oldLicensee, header.newLicensee),
    headerTitle: header.title,
    validation: validation.notes,
    attestedAt: now,
    attestedBy: username,
    createdAt: now,
    colourMode,
    hasCover: !!cover,
    animationChars: animation?.length,
  }

  // The claim keeps the upload one-shot even if two requests race.
  if (!(await claimPost(postId, rec.romId)))
    throw new ApiError(
      409,
      'ROM_LOCKED',
      'This post already has its ROM, and it cannot be changed.',
    )
  try {
    if (!(await storeRom(rec, romBase64, cover, animation)))
      throw new ApiError(
        409,
        'REJECT_DUPLICATE',
        'This ROM is being posted right now.',
      )
  } catch (err) {
    await releasePost(postId, rec.romId)
    if (err instanceof LibraryFullError)
      throw new ApiError(
        507,
        'LIBRARY_FULL',
        'The ROM library is full. Please contact the moderators.',
      )
    throw err
  }

  await attachPost(rec, postId)
  await refreshWikiPage()
  return {romId: rec.romId, postUrl: postUrl(postId)}
}

// --- Player --------------------------------------------------------------------

export async function routeRomMeta(postId: string): Promise<RomMetaRsp> {
  requireThisPost(postId)
  const romId = await getRomIdForPost(postId)
  const rec = romId ? await getRom(romId) : undefined
  if (rec?.status !== 'live') {
    const draft = await getDraft(postId)
    if (!draft)
      throw new ApiError(404, 'UNAVAILABLE', 'This ROM is no longer available.')
    return {
      state: 'draft',
      title: draft.title,
      description: draft.description,
      authorName: draft.authorName,
      isAuthor: !!context.userId && context.userId === draft.authorId,
    }
  }
  const cover = rec.hasCover ? await getRomCover(rec.romId) : undefined
  return {
    state: 'live',
    meta: publicMeta(rec),
    cover: cover ?? null,
    hasAnimation: !!rec.animationChars,
  }
}

export async function routeAnimation(postId: string): Promise<string> {
  const rec = await liveRomForPost(postId)
  const animation = rec.animationChars ? await getRomAnimation(rec) : undefined
  if (!animation)
    throw new ApiError(
      404,
      'UNAVAILABLE',
      'This cover animation is unavailable.',
    )
  return animation
}

async function playableRomForPost(postId: string): Promise<RomRecord> {
  const rec = await liveRomForPost(postId)
  const post = await reddit.getPostById(postId as T3)
  // Removed / queued posts stay playable for mods so they can review them.
  if (post.removed && !(await isModerator()))
    throw new ApiError(404, 'UNAVAILABLE', 'This ROM is no longer available.')
  return rec
}

async function serveRom(rec: RomRecord): Promise<GetRomRsp> {
  const romBase64 = await getRomBin(rec)
  if (!romBase64)
    throw new ApiError(404, 'UNAVAILABLE', 'This ROM is no longer available.')
  return {meta: publicMeta(rec), romBase64}
}

export async function routeGetRom(postId: string): Promise<GetRomRsp> {
  const rec = await playableRomForPost(postId)
  if (rec.original)
    throw new ApiError(
      403,
      'ORIGINAL_REQUIRED',
      rec.original.fileName
        ? `Choose your unmodified copy of “${rec.original.fileName}” to play.`
        : 'Choose the unmodified .gb or .gbc used for this patch.',
    )
  return serveRom(rec)
}

function mismatch(): never {
  throw new ApiError(
    403,
    'ORIGINAL_MISMATCH',
    'The original ROM does not match. Choose the same unmodified revision used for this patch.',
  )
}

export async function routeVerify(
  postId: string,
  req: IncomingMessage,
  prefix: boolean,
): Promise<GetRomRsp | PrefixRsp> {
  const rec = await playableRomForPost(postId)
  const original = rec.original
  if (!original)
    throw new ApiError(400, 'BAD_REQUEST', 'This post plays directly.')
  const split = limits.verificationPartBytes
  const large = original.sizeBytes > split
  if (prefix && !large) mismatch()
  const size = large
    ? prefix
      ? split
      : original.sizeBytes - split
    : original.sizeBytes
  const body = await readJson<VerifyReq>(req, 4 * Math.ceil(split / 3) + 1024)
  const bytes = decodeBase64Strict(body?.romBase64, size)
  const hash = large
    ? prefix
      ? original.prefixHash
      : original.suffixHash
    : original.sha256
  if (!bytes || sha256Hex(bytes) !== hash) mismatch()

  // Only a single-use receipt crosses requests for large originals. Neither part is stored.
  if (large) {
    const userId = context.userId ?? 'anonymous'
    if (prefix) {
      const token = randomBytes(24).toString('hex')
      const k = key.prefixReceipt(rec.romId, userId, token)
      await redis.hSet(k, {verified: '1'})
      try {
        await redis.expire(k, 120)
      } catch (err) {
        await redis.del(k)
        throw err
      }
      return {prefixReceipt: token}
    }
    const token = body.prefixReceipt
    if (
      typeof token !== 'string' ||
      !/^[a-f0-9]{48}$/.test(token) ||
      !(await redis.hDel(key.prefixReceipt(rec.romId, userId, token), [
        'verified',
      ]))
    )
      mismatch()
  }
  return serveRom(rec)
}

export async function routeGetSave(postId: string): Promise<GetSaveRsp> {
  const userId = requireUser()
  const rec = await liveRomForPost(postId)
  return {sramBase64: (await getSave(rec.romId, userId)) ?? null}
}

export async function routePutSave(
  postId: string,
  req: IncomingMessage,
): Promise<OkRsp> {
  const userId = requireUser()
  const rec = await liveRomForPost(postId)
  if (!(await hitRateLimit('save', userId, 40, 600)))
    throw new ApiError(
      429,
      'RATE_LIMITED',
      'Saving too often; try again shortly.',
    )
  const body = await readJson<Partial<PutSaveReq>>(
    req,
    Math.ceil((limits.saveMaxBytes * 4) / 3) + 1024,
  )
  const sram = decodeBase64Strict(body.sramBase64)
  if (
    !sram ||
    sram.length === 0 ||
    sram.length > limits.saveMaxBytes ||
    !body.sramBase64
  )
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid save data (max 128 KB).')
  try {
    await putSave(rec.romId, userId, body.sramBase64)
  } catch (err) {
    if (err instanceof LibraryFullError)
      throw new ApiError(
        507,
        'LIBRARY_FULL',
        'Storage is full; your save could not be stored.',
      )
    throw err
  }
  return {ok: true}
}
