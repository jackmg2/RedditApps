import {navigateTo, requestExpandedMode} from '@devvit/web/client'
import {apiPath, type RomMetaRsp} from '../shared/api.ts'
import {animateCover} from './animatedCover.ts'
import {api} from './lib/api.ts'
import {clear, el} from './lib/dom.ts'
import {getPostId} from './lib/post.ts'

// Inline feed view (spec §7.1): splash only — no WASM, no audio.
const root = document.getElementById('app') as HTMLElement

type LiveMeta = Extract<RomMetaRsp, {state: 'live'}>
type DraftMeta = Extract<RomMetaRsp, {state: 'draft'}>

/** Set while the post waits for its ROM, so returning to it re-checks. */
let waitingForRom = false
let disposeCover: (() => void) | undefined

async function init(quiet = false): Promise<void> {
  const postId = getPostId(root)
  if (!postId) return
  if (!quiet) {
    clear(root)
    root.append(el('p', {class: 'muted center'}, 'Loading…'))
  }
  const rsp = await api<RomMetaRsp>('GET', apiPath.romMeta(postId))
  if (quiet && rsp.ok && rsp.data.state === 'draft') return
  disposeCover?.()
  disposeCover = undefined
  clear(root)
  if (!rsp.ok) {
    root.append(
      el(
        'div',
        {class: 'splash-error'},
        el('p', {}, rsp.error.message),
        rsp.status === 404
          ? null
          : el(
              'button',
              {type: 'button', on: {click: () => void init()}},
              'Retry',
            ),
      ),
    )
    return
  }
  waitingForRom = rsp.data.state === 'draft'
  if (rsp.data.state === 'draft') renderDraft(rsp.data)
  else render(rsp.data)
}

// The upload screen opens on top of this view; refresh when it closes.
document.addEventListener('visibilitychange', () => {
  if (waitingForRom && document.visibilityState === 'visible') void init(true)
})
addEventListener('focus', () => {
  if (waitingForRom) void init(true)
})

function splashHeader(title: string, description: string): HTMLElement {
  return el(
    'header',
    {},
    el('h1', {}, title),
    description ? el('p', {class: 'description muted'}, description) : null,
  )
}

/** A post created from the menu whose author has not uploaded the ROM yet. */
function renderDraft({
  title,
  description,
  authorName,
  isAuthor,
}: DraftMeta): void {
  let action: HTMLElement
  if (isAuthor) {
    action = el('button', {type: 'button', class: 'primary'}, 'Upload ROM')
    action.addEventListener('click', ev =>
      requestExpandedMode(ev, 'upload', {title: 'Upload your ROM'}),
    )
  } else
    action = el(
      'p',
      {class: 'muted'},
      `Waiting for u/${authorName} to upload the ROM.`,
    )

  root.append(
    el(
      'article',
      {class: 'splash'},
      splashHeader(title, description),
      el('div', {class: 'cover placeholder', 'aria-hidden': 'true'}, 'GB'),
      el(
        'div',
        {class: 'splash-info'},
        isAuthor
          ? el(
              'p',
              {class: 'muted small'},
              'Upload the required files within an hour to make this post playable. The game cannot be replaced after upload.',
            )
          : null,
        action,
      ),
    ),
  )
}

function render({meta, cover, hasAnimation}: LiveMeta): void {
  const art = cover
    ? el('img', {class: 'cover', src: cover, alt: `Cover for ${meta.title}`})
    : el('div', {class: 'cover placeholder', 'aria-hidden': 'true'}, 'GB')

  const play = el('button', {type: 'button', class: 'primary'}, 'Play')
  play.addEventListener('click', ev =>
    requestExpandedMode(ev, 'player', {title: meta.title}),
  )

  const website = meta.sourceUrl
    ? el(
        'button',
        {type: 'button', on: {click: () => navigateTo(meta.sourceUrl)}},
        'Website',
      )
    : null

  const appLink = el(
    'a',
    {href: 'https://developers.reddit.com/apps/postyourgbgame'},
    'PostYourGBGame',
  )
  appLink.addEventListener('click', ev => {
    ev.preventDefault()
    navigateTo(appLink.href)
  })

  root.append(
    el(
      'article',
      {class: 'splash'},
      splashHeader(meta.title, meta.description),
      art,
      el(
        'div',
        {class: 'splash-info'},
        el('div', {class: 'splash-actions'}, play, website),
        meta.requiresOriginalRom
          ? el('p', {class: 'muted small'}, 'Original ROM required')
          : null,
      ),
      el('footer', {class: 'muted'}, 'by ', appLink),
    ),
  )
  if (hasAnimation && art instanceof HTMLImageElement)
    disposeCover = animateCover(meta.postId, art)
}

void init()
