import assert from 'node:assert/strict'
import {type TestContext, test} from 'node:test'
import {setImmediate} from 'node:timers/promises'
import {animateCover} from './animatedCover.ts'

/** Simulate an inline post whose browser initially denies playback. */
function setup(t: TestContext, reducedMotion = false) {
  const page = new EventTarget()
  const still = {
    isConnected: true,
    replaceWith() {},
    src: 'poster',
    alt: 'Game',
  }
  const button = {hidden: true, textContent: '', onclick() {}}
  let blocked = true
  const video = {
    isConnected: true,
    paused: true,
    muted: false,
    onplaying() {},
    onpause() {},
    async play() {
      if (blocked) throw new DOMException('Autoplay blocked', 'NotAllowedError')
      this.paused = false
      this.onplaying()
    },
    pause() {
      this.paused = true
      this.onpause()
    },
  }
  const globals = {
    window: new EventTarget(),
    document: Object.assign(page, {
      createElement(tag: string) {
        const node = tag === 'button' ? button : tag === 'video' ? video : {}
        return Object.assign(node, {setAttribute() {}, append() {}})
      },
    }),
    matchMedia: () => ({matches: reducedMotion}),
    IntersectionObserver: class {
      observe() {}
      disconnect() {}
    },
  }
  Object.assign(globalThis, globals)
  t.after(() => {
    for (const key of Object.keys(globals))
      Reflect.deleteProperty(globalThis, key)
  })
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json('data:video/mp4;base64,AQID'),
  )
  const dispose = animateCover('t3_post', still as HTMLImageElement)
  return {
    page,
    button,
    video,
    fetch,
    dispose,
    allow: () => {
      blocked = false
    },
  }
}

test('a blocked cover can start from a click without downloading the MP4 again', async t => {
  const {video, button, allow, fetch, dispose} = setup(t)
  await setImmediate()
  assert.equal(video.paused, true)
  assert.equal(button.hidden, false)
  assert.equal(button.textContent, 'Play preview')
  allow()
  button.onclick()
  await setImmediate()
  assert.equal(video.paused, false)
  assert.equal(video.muted, true)
  assert.equal(button.hidden, true)
  assert.equal(fetch.mock.callCount(), 1)
  dispose()
})

test('a paused cover resumes when the post reappears until the view is disposed', async t => {
  const {video, page, allow, dispose} = setup(t)
  await setImmediate()
  allow()
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(video.paused, false)
  dispose()
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(video.paused, true)
})

test('reduced motion waits for a click before fetching the preview', async t => {
  const {video, button, allow, fetch, dispose} = setup(t, true)
  assert.equal(fetch.mock.callCount(), 0)
  assert.equal(button.hidden, false)
  allow()
  button.onclick()
  await setImmediate()
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(video.paused, false)
  dispose()
})
