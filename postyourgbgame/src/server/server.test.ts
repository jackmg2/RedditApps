import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import type {AddressInfo, Server} from 'node:net'
import {after, before, beforeEach, test} from 'node:test'
import {
  type Context,
  reddit,
  runWithContext,
  scheduler,
  settings,
} from '@devvit/web/server'
import {submitUpload} from '../client/upload/transfer.ts'
import type {
  ErrorRsp,
  GetRomRsp,
  RomMetaRsp,
  UploadReq,
  UploadRsp,
} from '../shared/api.ts'
import {limits, type PrefixRsp, type UploadConfigRsp} from '../shared/api.ts'
import {makeBps} from '../test/bpsFixture.ts'
import {FakeRedis} from '../test/fakeRedis.ts'
import {makeRom, type RomSpec} from '../test/fixtures.ts'
import {sha256Hex} from './rom/validate.ts'
import {onReq} from './server.ts'
import {draftMaxAgeMs, expireDraft, sweepStaleDrafts} from './service.ts'
import {key} from './store/keys.ts'

type Ctx = {userId?: string; username?: string; postId?: string}
type Ui = {
  showToast?: {text: string}
  showForm?: {name: string; form: {fields: {name: string}[]}}
  navigateTo?: string
}

const fake = new FakeRedis()
let server: Server
let serverURL: string
let ctx: Ctx = {}
let mods = new Set<string>()
let appSettings: {[name: string]: unknown} = {}
let submitted: {[opt: string]: unknown}[] = []
let failSubmit = false
let removedPosts = new Set<string>()
let wiki = new Map<string, string>()
let wikiSettings: {[opt: string]: unknown}[] = []
let jobs: {name: string; data?: {postId?: string}; runAt: Date}[] = []
type AppPost = {id: string; subredditName: string; removed: boolean}
let appPosts: AppPost[] = []
let deletedPosts: string[] = []

const patches: [object, string, PropertyDescriptor | undefined][] = []
function patch(target: object, name: string, value: unknown): void {
  patches.push([target, name, Object.getOwnPropertyDescriptor(target, name)])
  Object.defineProperty(target, name, {
    value,
    configurable: true,
    writable: true,
  })
}

before(async () => {
  fake.install()
  patch(settings, 'getAll', async () => appSettings)
  patch(scheduler, 'runJob', async (job: (typeof jobs)[number]) => {
    jobs.push(job)
    return `job${jobs.length}`
  })
  patch(reddit, 'getCurrentUser', async () =>
    ctx.username
      ? {
          username: ctx.username,
          getModPermissionsForSubreddit: async () =>
            mods.has(ctx.username ?? '') ? ['all'] : [],
        }
      : undefined,
  )
  patch(reddit, 'getAppUser', async () => ({username: 'postyourgbgame'}))
  patch(reddit, 'submitCustomPost', async (opts: {[opt: string]: unknown}) => {
    if (failSubmit) throw new Error('nope')
    submitted.push(opts)
    const id = `t3_new${submitted.length}`
    return {id, url: `https://reddit.com/r/homebrew/comments/${id.slice(3)}/`}
  })
  patch(reddit, 'getPostById', async (id: string) => ({
    id,
    url: `https://reddit.com/r/homebrew/comments/${id.slice(3)}/`,
    authorName: 'alice',
    removed: removedPosts.has(id),
    remove: async () => {
      removedPosts.add(id)
    },
    addRemovalNote: async () => {},
  }))
  patch(reddit, 'getPostsByUser', (opts: {username: string}) =>
    (async function* () {
      if (opts.username !== 'postyourgbgame') return
      for (const p of appPosts)
        yield {
          ...p,
          removedByCategory: p.removed ? 'moderator' : undefined,
          isRemoved: () => p.removed,
          isSpam: () => false,
          delete: async () => {
            deletedPosts.push(p.id)
          },
        }
    })(),
  )
  patch(reddit, 'getWikiPage', async (_sub: string, page: string) => {
    const content = wiki.get(page)
    if (content === undefined) throw new Error('PAGE_NOT_CREATED')
    return {content}
  })
  const writeWiki = async (opts: {page: string; content: string}) => {
    wiki.set(opts.page, opts.content)
    return {}
  }
  patch(reddit, 'createWikiPage', writeWiki)
  patch(reddit, 'updateWikiPage', writeWiki)
  patch(
    reddit,
    'updateWikiPageSettings',
    async (opts: {[opt: string]: unknown}) => {
      wikiSettings.push(opts)
      return {}
    },
  )

  server = createServer((req, rsp) => {
    const context = {
      appName: 'postyourgbgame',
      appSlug: 'postyourgbgame',
      subredditName: 'homebrew',
      subredditId: 't5_sub',
      ...ctx,
    } as unknown as Context
    void runWithContext(context, () => onReq(req, rsp))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  serverURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

after(async () => {
  fake.restore()
  for (const [target, name, desc] of patches.reverse()) {
    if (desc) Object.defineProperty(target, name, desc)
    else delete (target as {[name: string]: unknown})[name]
  }
  await new Promise<void>((resolve, reject) =>
    server.close(err => (err ? reject(err) : resolve())),
  )
})

beforeEach(() => {
  fake.clear()
  ctx = {userId: 't2_alice', username: 'alice'}
  mods = new Set()
  appSettings = {}
  submitted = []
  failSubmit = false
  removedPosts = new Set()
  wiki = new Map()
  wikiSettings = []
  jobs = []
  appPosts = []
  deletedPosts = []
})

async function call<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<{status: number; json: T}> {
  const rsp = await fetch(`${serverURL}${path}`, {
    method,
    ...(body === undefined
      ? {}
      : {
          body: JSON.stringify(body),
          headers: {'Content-Type': 'application/json'},
        }),
  })
  return {status: rsp.status, json: (await rsp.json()) as T}
}

function uploadBody(
  spec: RomSpec = {},
  over: Partial<UploadReq> = {},
): UploadReq {
  const rom = makeRom(spec)
  return {
    fileName: 'game.gb',
    sizeBytes: rom.length,
    sourceUrl: 'https://example.com/src',
    colourMode: 'auto',
    romBase64: Buffer.from(rom).toString('base64'),
    attested: true,
    ...over,
  }
}

/** Menu form → post waiting for its ROM; returns the post id. */
async function createPost(
  title = 'My Game',
  description = 'A tiny demo.',
): Promise<string> {
  const rsp = await call<Ui>('POST', '/internal/form/create-rom-post', {
    title,
    description,
  })
  assert.ok(rsp.json.navigateTo, JSON.stringify(rsp.json))
  return `t3_new${submitted.length}`
}

/** Uploads into the given post as the current user. */
function upload(
  postId: string,
  spec: RomSpec = {},
): Promise<{status: number; json: UploadRsp & ErrorRsp}> {
  ctx = {...ctx, postId}
  return call('POST', `/api/rom/${postId}/upload`, uploadBody(spec))
}

async function uploadAsMod(
  spec: RomSpec = {},
): Promise<UploadRsp & {postId: string}> {
  mods.add('alice')
  const postId = await createPost()
  const rsp = await upload(postId, spec)
  assert.equal(rsp.status, 200, JSON.stringify(rsp.json))
  return {...rsp.json, postId}
}

test('default permissions: non-mods cannot create ROM posts', async () => {
  const menu = await call<Ui>('POST', '/internal/menu/upload', {})
  assert.match(menu.json.showToast?.text ?? '', /moderators/)
  const form = await call<Ui>('POST', '/internal/form/create-rom-post', {
    title: 'x',
  })
  assert.ok(form.json.showToast)
  assert.equal(submitted.length, 0)
  assert.equal(fake.data.size, 0)
})

test('the menu asks for a title and description first', async () => {
  mods.add('alice')
  const menu = await call<Ui>('POST', '/internal/menu/upload', {})
  assert.equal(menu.json.showForm?.name, 'createRomPost')
  assert.deepEqual(
    menu.json.showForm?.form.fields.map(f => f.name),
    ['title', 'description'],
  )
})

test('creating the post submits it as the user and waits for the ROM', async () => {
  mods.add('alice')
  const postId = await createPost()
  const opts = submitted[0]
  assert.equal(opts?.runAs, 'USER')
  assert.equal(opts?.entry, 'default')
  assert.deepEqual(opts?.postData, {kind: 'rom'})
  assert.equal(opts?.title, 'My Game')
  assert.deepEqual(opts?.userGeneratedContent, {
    text: 'My Game\n\nA tiny demo.',
  })

  ctx = {...ctx, postId}
  const mine = await call<RomMetaRsp>('GET', `/api/rom/${postId}/meta`)
  assert.deepEqual(mine.json, {
    state: 'draft',
    title: 'My Game',
    description: 'A tiny demo.',
    authorName: 'alice',
    isAuthor: true,
  })
  ctx = {userId: 't2_bob', username: 'bob', postId}
  const theirs = await call<RomMetaRsp>('GET', `/api/rom/${postId}/meta`)
  assert.equal(theirs.json.state === 'draft' && theirs.json.isAuthor, false)
  assert.equal((await call('GET', `/api/rom/${postId}`)).status, 404)
})

test('allowed usernames and allowEveryone open uploads', async () => {
  appSettings = {allowedUsernames: 'u/Alice'}
  assert.equal((await upload(await createPost(), {seed: 1})).status, 200)
  appSettings = {allowEveryone: true}
  ctx = {userId: 't2_bob', username: 'bob'}
  assert.equal((await upload(await createPost(), {seed: 2})).status, 200)
})

test('upload makes the post playable and lists it on the wiki page', async () => {
  const {postId, romId, postUrl} = await uploadAsMod()
  assert.ok(postUrl.includes(postId.slice(3)))
  assert.equal(await fake.impl.get(key.post(postId)), romId)
  assert.equal(fake.data.has(key.draft(postId)), false)
  assert.equal(await fake.impl.hGet(key.romMeta(romId), 'licence'), undefined)

  ctx = {userId: 't2_bob', username: 'bob', postId}
  const meta = await call<RomMetaRsp>('GET', `/api/rom/${postId}/meta`)
  assert.equal(meta.json.state, 'live')
  const rom = await call<GetRomRsp>('GET', `/api/rom/${postId}`)
  assert.equal(rom.status, 200)
  assert.equal(rom.json.romBase64, uploadBody().romBase64)
  assert.equal(rom.json.meta.title, 'My Game')
  assert.equal(rom.json.meta.uploaderName, 'alice')
  assert.equal(rom.json.meta.sourceUrl, 'https://example.com/src')
  assert.equal('uploaderId' in rom.json.meta, false)

  const page = wiki.get('homebrew-roms') ?? ''
  assert.match(
    page,
    /\[My Game\]\(https:\/\/www\.reddit\.com\/r\/homebrew\/comments\/new1\/\)/,
  )
  assert.match(page, /u\/alice/)
  assert.deepEqual(wikiSettings, [
    {
      subredditName: 'homebrew',
      page: 'homebrew-roms',
      listed: true,
      permLevel: 1,
    },
  ])
})

test('older games remain playable without exposing their stored licence', async () => {
  const {postId, romId} = await uploadAsMod()
  await fake.impl.hSet(key.romMeta(romId), {licence: 'MIT'})
  const preview = await call<RomMetaRsp>('GET', `/api/rom/${postId}/meta`)
  assert.ok(preview.json.state === 'live')
  assert.equal('licence' in preview.json.meta, false)
  assert.equal(preview.json.meta.sourceUrl, 'https://example.com/src')
  const game = await call<GetRomRsp>('GET', `/api/rom/${postId}`)
  assert.equal(game.status, 200)
  assert.equal(game.json.romBase64, uploadBody().romBase64)
  assert.equal('licence' in game.json.meta, false)
})

// A 1×1 PNG, in the same data URL format as the browser's canvas output.
const coverDataUrl =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAEElEQVR4AQEFAPr/AAAAAP8BBAEAeX5eMQAAAABJRU5ErkJggg=='

// Two 1×1 frames alternating between black and white.
const gif = Buffer.from(
  '47494638396101000100800000000000ffffff21ff0b4e45545343415045322e300301000000' +
    '21f904000a0000002c0000000001000100000202440100' +
    '21f904000a0000002c00000000010001000002024c01003b',
  'hex',
)

/** Container fixture for the server's MP4 track and length checks. */
function mp4(handler = 'vide', size = 128): Buffer {
  function box(type: string, data: Buffer): Buffer {
    const header = Buffer.alloc(8)
    header.writeUInt32BE(8 + data.length)
    header.write(type, 4)
    return Buffer.concat([header, data])
  }
  const ftyp = box('ftyp', Buffer.from('isom0000mp42'))
  const hdlr = box(
    'hdlr',
    Buffer.concat([Buffer.alloc(8), Buffer.from(handler)]),
  )
  const moov = box('moov', box('trak', box('mdia', hdlr)))
  const mdat = box('mdat', Buffer.alloc(size - ftyp.length - moov.length - 8))
  return Buffer.concat([ftyp, moov, mdat])
}

test('a chosen cover appears in the post preview and is deleted with either type of game', async () => {
  mods.add('alice')
  for (const requireOriginalRom of [false, true]) {
    appSettings = {requireOriginalRom}
    const postId = await createPost()
    ctx = {...ctx, postId}
    const path = `/api/rom/${postId}`
    const body = requireOriginalRom ? patchedBody() : uploadBody()
    const damaged = Buffer.from(coverDataUrl.split(',')[1] ?? '', 'base64')
    damaged.writeUInt32BE(0, damaged.length - 16) // corrupt the image-data checksum
    const badCover = await call<ErrorRsp>('POST', `${path}/upload`, {
      ...body,
      coverDataUrl: `data:image/png;base64,${damaged.toString('base64')}`,
    })
    assert.equal(badCover.status, 400)
    assert.equal(fake.data.has(key.post(postId)), false)
    const uploaded = await call<UploadRsp>('POST', `${path}/upload`, {
      ...body,
      sourceUrl: '',
      coverDataUrl,
    })
    assert.equal(uploaded.status, 200)
    const meta = await call<RomMetaRsp>('GET', `${path}/meta`)
    assert.ok(meta.json.state === 'live' && meta.json.meta.hasCover)
    assert.equal(meta.json.cover, coverDataUrl)
    assert.equal(meta.json.hasAnimation, false)
    assert.equal((await call('GET', `${path}/animation`)).status, 404)
    assert.equal(meta.json.meta.sourceUrl, '')
    await call('POST', '/internal/trigger/post-delete', {postId, source: 1})
    assert.equal(
      await fake.impl.get(key.romCover(uploaded.json.romId)),
      undefined,
    )
  }
})

test('animated covers keep their original bytes separate from the still, including on protected posts', async () => {
  mods.add('alice')
  for (const [type, bytes] of [
    ['image/gif', gif],
    ['video/mp4', mp4()],
  ] as const) {
    const requireOriginalRom = type === 'video/mp4'
    appSettings = {requireOriginalRom}
    const postId = await createPost()
    ctx = {...ctx, postId}
    const path = `/api/rom/${postId}`
    const body = requireOriginalRom ? patchedBody() : uploadBody()
    const base64 = bytes.toString('base64')
    const uploaded = await call<UploadRsp>('POST', `${path}/upload`, {
      ...body,
      coverDataUrl,
      animation: {type, base64},
    })
    assert.equal(uploaded.status, 200)
    const meta = await call<RomMetaRsp>('GET', `${path}/meta`)
    assert.ok(meta.json.state === 'live' && meta.json.hasAnimation)
    assert.equal(meta.json.cover, coverDataUrl)
    assert.ok(!JSON.stringify(meta.json).includes(base64))
    const media = `data:${type};base64,${base64}`
    assert.equal((await call('GET', `${path}/animation`)).json, media)
    assert.equal(
      Number(await fake.impl.get(key.storageBytes)),
      body.romBase64.length + coverDataUrl.length + media.length,
    )
    ctx = {...ctx, postId: 't3_other'}
    assert.equal((await call('GET', `${path}/animation`)).status, 403)
    await call('POST', '/internal/trigger/post-delete', {postId, source: 1})
    assert.equal(fake.data.has(key.romAnimation(uploaded.json.romId)), false)
    assert.equal(await fake.impl.get(key.storageBytes), '0')
  }
})

test('invalid, oversized or audio-only covers leave the draft available for a retry', async () => {
  mods.add('alice')
  const postId = await createPost()
  ctx = {...ctx, postId}
  const path = `/api/rom/${postId}/upload`
  const body = uploadBody()
  for (const [type, bytes] of [
    ['image/gif', gif.subarray(0, -1)],
    ['video/mp4', gif],
    ['video/mp4', mp4('soun')],
    ['video/mp4', mp4().subarray(0, -1)],
    ['image/svg+xml', gif],
    ['video/mp4', mp4('vide', limits.animationMaxBytes + 1)],
  ] as const) {
    const rsp = await call<ErrorRsp>('POST', path, {
      ...body,
      coverDataUrl,
      animation: {type, base64: bytes.toString('base64')},
    })
    assert.equal(rsp.status, 400)
    assert.equal(rsp.json.error, 'BAD_REQUEST')
  }
  const animation = {type: 'image/gif', base64: gif.toString('base64')}
  assert.equal((await call('POST', path, {...body, animation})).status, 400)
  assert.equal(fake.data.has(key.post(postId)), false)
  assert.equal((await upload(postId)).status, 200)
})

test('a large cover alone can trigger a multipart upload without changing the ROM', async t => {
  mods.add('alice')
  appSettings = {maxRomSizeKB: 32}
  const postId = await createPost()
  ctx = {...ctx, postId}
  const path = `/api/rom/${postId}`
  const animation = {
    type: 'video/mp4' as const,
    base64: mp4('vide', 2 * 1024 * 1024).toString('base64'),
  }
  const body = uploadBody({}, {coverDataUrl, animation})
  const fetchFromTest = globalThis.fetch
  const requests: string[] = []
  t.mock.method(globalThis, 'fetch', (input: string, opts?: RequestInit) => {
    requests.push(input)
    return fetchFromTest(new URL(input, serverURL), opts)
  })
  const uploaded = await submitUpload(postId, body)
  assert.ok(uploaded.ok)
  assert.deepEqual(requests, [
    `${path}/upload/part`,
    `${path}/upload/part`,
    `${path}/upload`,
  ])
  assert.equal(
    (await call<GetRomRsp>('GET', path)).json.romBase64,
    body.romBase64,
  )
  assert.equal(
    (await call('GET', `${path}/animation`)).json,
    `data:video/mp4;base64,${animation.base64}`,
  )
})

test('a ROM cannot be replaced once uploaded', async () => {
  const {postId, romId} = await uploadAsMod()
  const again = await upload(postId, {seed: 9})
  assert.equal(again.status, 409)
  assert.equal(again.json.error, 'ROM_LOCKED')
  assert.equal(
    (await call<ErrorRsp>('GET', `/api/rom/${postId}/upload`)).json.error,
    'ROM_LOCKED',
  )
  assert.equal(await fake.impl.get(key.post(postId)), romId)
})

test('only the post author can upload its ROM', async () => {
  appSettings = {allowEveryone: true}
  const postId = await createPost()
  ctx = {userId: 't2_bob', username: 'bob'}
  const rsp = await upload(postId)
  assert.equal(rsp.status, 403)
  assert.match(rsp.json.message, /u\/alice/)
  ctx = {userId: 't2_alice', username: 'alice'}
  assert.equal((await upload(postId)).status, 200)
})

test('uploads are scoped to the post they come from', async () => {
  mods.add('alice')
  const postId = await createPost()
  ctx = {...ctx, postId: 't3_other'}
  assert.equal(
    (await call('POST', `/api/rom/${postId}/upload`, uploadBody())).status,
    403,
  )
})

test('one waiting post per user; a removed one is forgotten', async () => {
  mods.add('alice')
  const postId = await createPost()
  const again = await call<Ui>('POST', '/internal/menu/upload', {})
  assert.ok(again.json.navigateTo?.includes(postId.slice(3)))
  assert.equal(again.json.showForm, undefined)

  removedPosts.add(postId)
  const fresh = await call<Ui>('POST', '/internal/menu/upload', {})
  assert.equal(fresh.json.showForm?.name, 'createRomPost')
  assert.equal(fake.data.has(key.draft(postId)), false)
})

test('ROM bytes are only served to the post they belong to', async () => {
  const {postId} = await uploadAsMod()
  ctx = {userId: 't2_bob', username: 'bob', postId: 't3_other'}
  assert.equal((await call('GET', `/api/rom/${postId}`)).status, 403)
})

test('removed posts are not playable except by mods', async () => {
  const {postId} = await uploadAsMod()
  removedPosts.add(postId)
  ctx = {userId: 't2_bob', username: 'bob', postId}
  assert.equal((await call('GET', `/api/rom/${postId}`)).status, 404)
  mods.add('bob')
  assert.equal((await call('GET', `/api/rom/${postId}`)).status, 200)
})

test('validation failures store nothing and allow a retry', async () => {
  mods.add('alice')
  const postId = await createPost()
  const rsp = await upload(postId, {title: 'TETRIS'})
  assert.equal(rsp.status, 422)
  assert.equal(rsp.json.error, 'REJECT_TITLE')
  assert.equal(fake.data.has(key.post(postId)), false)
  assert.equal(
    [...fake.data.keys()].some(k => k.startsWith('hb:rom:')),
    false,
  )
  assert.equal((await upload(postId)).status, 200)
})

test('declared size must match the decoded bytes', async () => {
  mods.add('alice')
  const postId = await createPost()
  ctx = {...ctx, postId}
  const body = uploadBody()
  const rsp = await call<ErrorRsp>('POST', `/api/rom/${postId}/upload`, {
    ...body,
    sizeBytes: body.sizeBytes + 1,
  })
  assert.equal(rsp.status, 400)
})

test('duplicates point at the existing post', async () => {
  const {postId} = await uploadAsMod()
  const second = await createPost('Copy')
  const rsp = await upload(second)
  assert.equal(rsp.status, 409)
  assert.equal(rsp.json.error, 'REJECT_DUPLICATE')
  assert.ok(rsp.json.existingPostUrl?.includes(postId.slice(3)))
  assert.equal(fake.data.has(key.post(second)), false)
})

function patchedBody(
  source: RomSpec = {},
  target: RomSpec = {seed: 2},
): UploadReq {
  return uploadBody(source, {
    patch: {
      fileName: 'game.bps',
      base64: makeBps(makeRom(source), makeRom(target)).toString('base64'),
    },
  })
}

test('protected posts store the patched game and require the original bytes on every play', async () => {
  mods.add('alice')
  appSettings = {requireOriginalRom: true}
  const postId = await createPost()
  ctx = {...ctx, postId}
  const path = `/api/rom/${postId}`
  const config = await call<UploadConfigRsp>('GET', `${path}/upload`)
  assert.equal(config.json.requireOriginalRom, true)
  assert.match(config.json.contentWarning, /BPS patch/)
  const body = {
    ...patchedBody({title: 'TETRIS'}),
    fileName: 'private/folder/Tetris (USA, Rev 1).gb',
  }
  assert.equal((await call('POST', `${path}/upload`, uploadBody())).status, 400)
  const wrongPatch = {...body, romBase64: uploadBody().romBase64}
  assert.equal(
    (await call<ErrorRsp>('POST', `${path}/upload`, wrongPatch)).json.error,
    'REJECT_PATCH',
  )
  const uploaded = await call<UploadRsp>('POST', `${path}/upload`, body)
  assert.equal(uploaded.status, 200, JSON.stringify(uploaded.json))
  const target = uploadBody({seed: 2}).romBase64
  assert.equal(await fake.impl.get(key.romBin(uploaded.json.romId)), target)
  const meta = await call<RomMetaRsp>('GET', `${path}/meta`)
  assert.ok(meta.json.state === 'live' && meta.json.meta.requiresOriginalRom)
  assert.ok(
    !JSON.stringify(meta.json).includes(sha256Hex(makeRom({title: 'TETRIS'}))),
  )
  const keys = [...fake.data.keys()]
  appSettings = {}
  for (const viewer of [{userId: 't2_bob', username: 'bob'}, {}]) {
    ctx = {...viewer, postId}
    const prompt = await call<ErrorRsp>('GET', path)
    assert.equal(prompt.json.error, 'ORIGINAL_REQUIRED')
    assert.ok(prompt.json.message.includes('Tetris (USA, Rev 1).gb'))
    assert.ok(!prompt.json.message.includes('private/folder'))
    for (const input of [
      {romBase64: target},
      {romBase64: Buffer.alloc(2 * 32768).toString('base64')},
      {sha256: sha256Hex(makeRom({title: 'TETRIS'}))},
    ]) {
      const denied = await call<ErrorRsp>('POST', `${path}/verify`, input)
      assert.equal(denied.json.error, 'ORIGINAL_MISMATCH')
      assert.ok(!('romBase64' in denied.json))
    }
    assert.equal(
      (
        await call<GetRomRsp>('POST', `${path}/verify`, {
          romBase64: body.romBase64,
        })
      ).json.romBase64,
      target,
    )
    assert.equal((await call('GET', path)).status, 403)
  }
  assert.deepEqual([...fake.data.keys()], keys)
  ctx = {postId: 't3_other'}
  assert.equal(
    (await call('POST', `${path}/verify`, {romBase64: body.romBase64})).status,
    403,
  )
  removedPosts.add(postId)
  ctx = {postId}
  assert.equal(
    (await call('POST', `${path}/verify`, {romBase64: body.romBase64})).status,
    404,
  )
})

test('publication mode changes cannot accidentally publish an original, and open posts stay open', async () => {
  const {postId} = await uploadAsMod()
  const second = await createPost()
  ctx = {...ctx, postId: second}
  assert.equal(
    (await call('POST', `/api/rom/${second}/upload`, patchedBody())).status,
    400,
  )
  appSettings = {
    requireOriginalRom: true,
    contentWarningText: 'Community warning',
  }
  const config = await call<UploadConfigRsp>('GET', `/api/rom/${second}/upload`)
  assert.equal(config.json.contentWarning, 'Community warning')
  assert.equal((await upload(second)).status, 400)
  ctx = {...ctx, postId}
  const open = await call<GetRomRsp>('GET', `/api/rom/${postId}`)
  assert.equal(open.status, 200)
  assert.equal(open.json.meta.requiresOriginalRom, false)
})

test('patch validation enforces both moderator lists, checks the output and deduplicates by result', async () => {
  mods.add('alice')
  const first = await createPost()
  ctx = {...ctx, postId: first}
  const source = {title: 'TETRIS'}
  const target = {title: 'MYHACK'}
  const body = patchedBody(source, target)
  const path = `/api/rom/${first}/upload`
  for (const spec of [source, target]) {
    appSettings = {
      requireOriginalRom: true,
      extraBlockedHashes: sha256Hex(makeRom(spec)),
    }
    assert.equal(
      (await call<ErrorRsp>('POST', path, body)).json.error,
      'REJECT_HASH',
    )
    appSettings = {requireOriginalRom: true, extraBlockedTitles: spec.title}
    assert.equal(
      (await call<ErrorRsp>('POST', path, body)).json.error,
      'REJECT_TITLE',
    )
  }
  appSettings = {requireOriginalRom: true}
  assert.equal(
    (
      await call<ErrorRsp>(
        'POST',
        path,
        patchedBody(source, {...source, seed: 1}),
      )
    ).json.error,
    'REJECT_TITLE',
  )
  assert.equal(
    (await call<ErrorRsp>('POST', path, patchedBody(source, {logo: false})))
      .json.error,
    'REJECT_NOT_GB',
  )
  assert.equal(fake.data.has(key.post(first)), false)
  assert.equal((await call('POST', path, body)).status, 200)
  const second = await createPost()
  ctx = {...ctx, postId: second}
  const secondPath = `/api/rom/${second}/upload`
  assert.equal(
    (await call<ErrorRsp>('POST', secondPath, patchedBody({}, target))).json
      .error,
    'REJECT_DUPLICATE',
  )
  assert.equal(
    (await call('POST', secondPath, patchedBody(source, {...target, seed: 5})))
      .status,
    200,
  )
})

test('4 MiB originals and patches with a 3 MiB video fit the upload, Redis and verification limits', async t => {
  mods.add('alice')
  appSettings = {requireOriginalRom: true, maxRomSizeKB: 4096}
  const postId = await createPost()
  ctx = {...ctx, postId}
  const path = `/api/rom/${postId}`
  const source = {romSizeCode: 7}
  const target = {...source, seed: 11}
  const body = patchedBody(source, target)
  body.coverDataUrl = coverDataUrl
  body.animation = {
    type: 'video/mp4',
    base64: mp4('vide', limits.animationMaxBytes).toString('base64'),
  }
  const fetchFromTest = globalThis.fetch
  t.mock.method(globalThis, 'fetch', (input: string, opts?: RequestInit) => {
    if (typeof opts?.body === 'string') assert.ok(opts.body.length < 4_000_000)
    return fetchFromTest(new URL(input, serverURL), opts)
  })
  // Interrupted uploads cannot borrow pieces from a different transfer.
  const interrupted = await call('POST', `${path}/upload`, {
    ...body,
    romBase64: '',
    patch: {fileName: 'x.bps', base64: ''},
    animation: undefined,
    transfer: {parts: 2, transferId: randomUUID()},
  })
  assert.equal(interrupted.status, 409)
  const uploaded = await submitUpload(postId, body)
  assert.ok(uploaded.ok, JSON.stringify(uploaded))
  const id = uploaded.data.romId
  assert.ok(fake.data.has(key.romBinTail(id)))
  assert.ok(fake.data.has(key.romAnimationTail(id)))
  assert.equal(
    (await call('GET', `${path}/animation`)).json,
    `data:video/mp4;base64,${body.animation.base64}`,
  )
  assert.ok(![...fake.data.keys()].some(k => k.includes(':part:')))
  const original = Buffer.from(makeRom(source))
  const prefix = original
    .subarray(0, limits.verificationPartBytes)
    .toString('base64')
  const suffix = original
    .subarray(limits.verificationPartBytes)
    .toString('base64')
  const verify = (romBase64: string, prefixReceipt?: string) =>
    call<GetRomRsp>('POST', `${path}/verify`, {romBase64, prefixReceipt})
  assert.equal((await verify(suffix)).status, 403)
  assert.equal(
    (await call('POST', `${path}/verify/prefix`, {romBase64: suffix})).status,
    403,
  )
  const receipt = await call<PrefixRsp>('POST', `${path}/verify/prefix`, {
    romBase64: prefix,
  })
  assert.equal(receipt.status, 200)
  assert.equal((await verify(prefix, receipt.json.prefixReceipt)).status, 403)
  ctx = {userId: 't2_other', postId}
  assert.equal((await verify(suffix, receipt.json.prefixReceipt)).status, 403)
  ctx = {userId: 't2_alice', postId}
  const verified = await verify(suffix, receipt.json.prefixReceipt)
  assert.equal(verified.status, 200)
  assert.equal(
    verified.json.romBase64,
    Buffer.from(makeRom(target)).toString('base64'),
  )
  assert.equal((await verify(suffix, receipt.json.prefixReceipt)).status, 403)
  await call('POST', '/internal/trigger/post-delete', {postId, source: 1})
  assert.equal(fake.data.has(key.romBinTail(id)), false)
  assert.equal(fake.data.has(key.romAnimation(id)), false)
  assert.equal(fake.data.has(key.romAnimationTail(id)), false)
})

test('failed post creation stores nothing', async () => {
  mods.add('alice')
  failSubmit = true
  const rsp = await call<Ui>('POST', '/internal/form/create-rom-post', {
    title: 'My Game',
  })
  assert.match(rsp.json.showToast?.text ?? '', /did not accept/)
  assert.equal(
    [...fake.data.keys()].some(k => k.startsWith('hb:draft')),
    false,
  )
})

test('per-user quota is checked before creating a post', async () => {
  appSettings = {maxRomsPerUser: 1}
  await uploadAsMod({seed: 1})
  const rsp = await call<Ui>('POST', '/internal/menu/upload', {})
  assert.match(rsp.json.showToast?.text ?? '', /limit of 1 ROMs/)
})

test('saves round-trip and are size-checked', async () => {
  const {postId} = await uploadAsMod()
  ctx = {userId: 't2_bob', username: 'bob', postId}
  assert.equal(
    (await call<{sramBase64: null}>('GET', `/api/rom/${postId}/save`)).json
      .sramBase64,
    null,
  )
  const sram = Buffer.alloc(8192, 7).toString('base64')
  assert.equal(
    (await call('PUT', `/api/rom/${postId}/save`, {sramBase64: sram})).status,
    200,
  )
  assert.equal(
    (await call<{sramBase64: string}>('GET', `/api/rom/${postId}/save`)).json
      .sramBase64,
    sram,
  )
  const big = Buffer.alloc(128 * 1024 + 1).toString('base64')
  assert.equal(
    (await call('PUT', `/api/rom/${postId}/save`, {sramBase64: big})).status,
    400,
  )
})

test('the blocklist form needs the posts permission and replaces both lists', async () => {
  const denied = await call<Ui>('POST', '/internal/menu/blocklist', {})
  assert.equal(denied.json.showForm, undefined)
  assert.equal(
    (await call<Ui>('POST', '/internal/form/blocklist', {titles: 'X'})).json
      .showForm,
    undefined,
  )
  assert.equal(fake.data.has(key.blockedTitles), false)

  mods.add('alice')
  const form = await call<Ui>('POST', '/internal/menu/blocklist', {})
  assert.equal(form.json.showForm?.name, 'blocklist')
  const hash = 'AB'.repeat(32)
  const saved = await call<Ui>('POST', '/internal/form/blocklist', {
    titles: 'MYCLONE\nFOO*\nMYCLONE',
    hashes: `${hash}\nnot-a-hash`,
  })
  assert.match(saved.json.showToast?.text ?? '', /2 titles, 1 hash \(1 invalid/)
  assert.deepEqual(await fake.impl.hKeys(key.blockedHashes), [
    hash.toLowerCase(),
  ])

  await call('POST', '/internal/form/blocklist', {titles: '', hashes: ''})
  assert.equal(fake.data.has(key.blockedTitles), false)
})

test('a mod removal through Reddit triggers cleanup (removal sync)', async () => {
  const {postId, romId} = await uploadAsMod()
  const rsp = await call('POST', '/internal/trigger/mod-action', {
    action: 'removelink',
    moderator: {name: 'somemod'},
    targetPost: {id: postId},
  })
  assert.equal(rsp.status, 200)
  assert.equal(await fake.impl.get(key.post(postId)), undefined)
  assert.deepEqual(await fake.impl.hGetAll(key.romMeta(romId)), {})
  assert.match(wiki.get('homebrew-roms') ?? '', /No ROMs have been posted yet/)
})

test('the daily job and app upgrades delete removed app-authored posts', async () => {
  const {postId, romId} = await uploadAsMod()
  appPosts = [
    {id: postId, subredditName: 'homebrew', removed: true},
    {id: 't3_live', subredditName: 'homebrew', removed: false},
    {id: 't3_elsewhere', subredditName: 'othersub', removed: true},
  ]
  const rsp = await call('POST', '/internal/scheduler/removed-posts-sweep')
  assert.equal(rsp.status, 200)
  assert.deepEqual(deletedPosts, [postId])
  assert.equal(await fake.impl.get(key.post(postId)), undefined)
  assert.deepEqual(await fake.impl.hGetAll(key.romMeta(romId)), {})

  deletedPosts = []
  appPosts = [{id: 't3_old', subredditName: 'homebrew', removed: true}]
  assert.equal(
    (await call('POST', '/internal/trigger/app-upgrade')).status,
    200,
  )
  assert.deepEqual(deletedPosts, ['t3_old'])
})

test('post deletion triggers cleanup, for ROM posts and waiting posts', async () => {
  const {postId, romId} = await uploadAsMod()
  await call('POST', '/internal/trigger/post-delete', {postId, source: 1})
  assert.equal(await fake.impl.get(key.romBin(romId)), undefined)

  const waiting = await createPost('Later')
  await call('POST', '/internal/trigger/post-delete', {
    postId: waiting,
    source: 1,
  })
  assert.equal(fake.data.has(key.draft(waiting)), false)
  assert.equal(fake.data.has(key.userDraft('t2_alice')), false)
})

test('posts that never get their ROM are removed after one hour', async () => {
  mods.add('alice')
  const before = Date.now()
  const postId = await createPost()
  assert.equal(jobs.length, 1)
  assert.equal(jobs[0]?.name, 'draft-expiry')
  assert.deepEqual(jobs[0]?.data, {postId})
  const delay = (jobs[0]?.runAt.getTime() ?? 0) - before
  assert.ok(delay >= draftMaxAgeMs && delay < draftMaxAgeMs + 5000, `${delay}`)

  // A job that fires early (or a sweep before the hour) leaves it alone.
  await call('POST', '/internal/scheduler/draft-expiry', jobs[0])
  assert.equal(removedPosts.has(postId), false)
  assert.equal(await sweepStaleDrafts(Date.now()), 0)

  const later = Date.now() + draftMaxAgeMs
  assert.equal(await expireDraft(postId, later), true)
  assert.ok(removedPosts.has(postId))
  assert.equal(fake.data.has(key.draft(postId)), false)
  assert.equal(fake.data.has(key.userDraft('t2_alice')), false)
})

test('the expiry job spares posts that got their ROM', async () => {
  const {postId} = await uploadAsMod()
  assert.equal(await expireDraft(postId, Date.now() + draftMaxAgeMs), false)
  assert.equal(removedPosts.has(postId), false)

  // Upload still in progress: the post is claimed but its draft remains.
  const uploading = await createPost('Second')
  await fake.impl.set(key.post(uploading), 'someromid')
  assert.equal(await expireDraft(uploading, Date.now() + draftMaxAgeMs), false)
  assert.equal(removedPosts.has(uploading), false)
})

test('the daily sweep removes overdue posts whose job was missed', async () => {
  mods.add('alice')
  const postId = await createPost()
  assert.equal(await sweepStaleDrafts(Date.now() + draftMaxAgeMs + 1000), 1)
  assert.ok(removedPosts.has(postId))
})

test('settings validators enforce ranges and safe wiki page names', async () => {
  const bad = await call<{success: boolean}>(
    'POST',
    '/internal/settings/validate-max-rom-size',
    {value: 8192},
  )
  assert.equal(bad.json.success, false)
  const ok = await call<{success: boolean}>(
    'POST',
    '/internal/settings/validate-max-roms-per-user',
    {value: 5},
  )
  assert.equal(ok.json.success, true)
  for (const [value, success] of [
    ['games/homebrew', true],
    ['config/automoderator', false],
    ['index', false],
    ['Has Spaces', false],
  ] as const) {
    const rsp = await call<{success: boolean}>(
      'POST',
      '/internal/settings/validate-wiki-page',
      {value},
    )
    assert.equal(rsp.json.success, success, value)
  }
})

test('unknown routes 404', async () => {
  assert.equal((await call('GET', '/nope')).status, 404)
  assert.equal((await call('DELETE', '/api/rom/t3_x/upload')).status, 405)
})
