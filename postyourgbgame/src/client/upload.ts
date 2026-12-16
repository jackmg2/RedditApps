import {exitExpandedMode, navigateTo} from '@devvit/web/client'
import {
  apiPath,
  colourModes,
  limits,
  maxPatchBytes,
  type UploadConfigRsp,
  type UploadReq,
} from '../shared/api.ts'
import {
  type ColourMode,
  cartTypes,
  isCgbAware,
  isCgbOnly,
  minRomSize,
  parseHeader,
  type RomHeader,
} from '../shared/rom.ts'
import {api} from './lib/api.ts'
import {bytesToBase64} from './lib/base64.ts'
import {
  append,
  clear,
  el,
  formatBytes,
  modal,
  renderPlainText,
} from './lib/dom.ts'
import {getPostId} from './lib/post.ts'
import {
  type ChosenCover,
  captureCover,
  createCoverPicker,
} from './upload/cover.ts'
import {submitUpload} from './upload/transfer.ts'

const root = document.getElementById('app') as HTMLElement

const colourLabels: {[M in ColourMode]: string} = {
  auto: 'Auto (from the ROM header)',
  dmg: 'Force original Game Boy',
  cgb: 'Force Game Boy Color',
}

// Expanded view of a post created from the "Post a homebrew ROM" menu: the
// post's author uploads its one and only ROM here.
async function init(): Promise<void> {
  const postId = getPostId(root)
  if (!postId) return
  clear(root)
  root.append(el('p', {class: 'muted center'}, 'Loading…'))
  const rsp = await api<UploadConfigRsp>('GET', apiPath.upload(postId))
  clear(root)
  if (!rsp.ok) {
    // 4xx: this post is not (or no longer) waiting for this user's ROM.
    const retryable = rsp.status === 0 || rsp.status >= 500
    root.append(
      el(
        'section',
        {class: 'page'},
        el('h1', {}, 'Upload your ROM'),
        el('p', {class: retryable ? 'error' : ''}, rsp.error.message),
        retryable
          ? el(
              'button',
              {type: 'button', on: {click: () => void init()}},
              'Retry',
            )
          : null,
      ),
    )
    return
  }
  const config = rsp.data
  if (await contentWarning(config)) renderForm(config, postId)
  else {
    root.append(
      el(
        'section',
        {class: 'page'},
        el('p', {class: 'muted'}, 'Upload cancelled.'),
      ),
    )
  }
}

/** Content warning (spec §3.2), shown before every upload. */
async function contentWarning(config: UploadConfigRsp): Promise<boolean> {
  let accepted = false
  await modal(
    close => {
      const check = el('input', {type: 'checkbox', id: 'attest'})
      const ok = el(
        'button',
        {type: 'button', class: 'primary', disabled: true},
        'I understand',
      )
      check.addEventListener('change', () => {
        ok.disabled = !check.checked
      })
      ok.addEventListener('click', () => {
        accepted = check.checked
        close()
      })
      const cancel = el('button', {type: 'button'}, 'Cancel')
      cancel.addEventListener('click', ev => {
        close()
        try {
          exitExpandedMode(ev as MouseEvent)
        } catch {}
      })
      return el(
        'div',
        {class: 'warning'},
        el(
          'div',
          {class: 'warning-text'},
          renderPlainText(config.contentWarning),
        ),
        el(
          'label',
          {class: 'check'},
          check,
          config.requireOriginalRom
            ? ' I have permission to upload these files and share the patched game.'
            : ' I confirm the above',
        ),
        el('div', {class: 'modal-actions'}, cancel, ok),
      )
    },
    {dismissable: false},
  )
  return accepted
}

type Picked = {file: File; bytes: Uint8Array; header: RomHeader | undefined}

function renderForm(config: UploadConfigRsp, postId: string): void {
  let picked: Picked | undefined

  const file = el('input', {type: 'file', accept: '.gb,.gbc', required: true})
  const patch = config.requireOriginalRom
    ? el('input', {type: 'file', accept: '.bps', required: true})
    : null
  const cover = createCoverPicker()
  const fileInfo = el('div', {class: 'file-info'})
  const sourceUrl = el('input', {
    type: 'url',
    placeholder: 'https://…',
  })
  sourceUrl.maxLength = limits.sourceUrlMax
  const colour = el('select')
  for (const m of colourModes) {
    const opt = el('option', {}, colourLabels[m])
    opt.value = m
    colour.append(opt)
  }
  const submit = el('button', {type: 'submit', class: 'primary'}, 'Upload ROM')
  const status = el('div', {class: 'upload-status', role: 'status'})

  file.addEventListener('change', () => {
    void (async () => {
      picked = undefined
      clear(fileInfo)
      const f = file.files?.[0]
      if (!f) return
      if (f.size > config.maxRomSizeKB * 1024) {
        fileInfo.append(
          el(
            'p',
            {class: 'error'},
            'This ROM exceeds the community size limit.',
          ),
        )
        return
      }
      const bytes = new Uint8Array(await f.arrayBuffer())
      if (file.files?.[0] !== f) return
      picked = {file: f, bytes, header: parseHeader(bytes)}
      renderFileInfo(fileInfo, picked, config)
    })().catch(() =>
      showError(
        status,
        'Could not read the ROM. Please select it again.',
        config,
      ),
    )
  })

  const form = el(
    'form',
    {class: 'form page'},
    el('h1', {}, config.title),
    config.description ? el('p', {class: 'muted'}, config.description) : null,
    el(
      'p',
      {class: 'muted small'},
      'Once uploaded, the ROM cannot be changed. To post a different version, delete this post and create a new one.',
    ),
    el(
      'label',
      {},
      `${patch ? 'Unmodified original ROM' : 'ROM file'} (.gb or .gbc, max ${formatBytes(config.maxRomSizeKB * 1024)})`,
      file,
    ),
    config.requireOriginalRom
      ? el(
          'p',
          {class: 'muted small'},
          'Players will see the original ROM filename when choosing their copy.',
        )
      : null,
    fileInfo,
    patch ? el('label', {}, 'BPS patch (.bps)', patch) : null,
    el('label', {}, 'Project website (optional)', sourceUrl),
    el('label', {}, 'Colour mode', colour),
    cover.element,
    status,
    el('div', {class: 'form-actions'}, submit),
  )

  form.addEventListener('submit', ev => {
    ev.preventDefault()
    if (!picked) {
      showError(status, 'Pick a ROM file first.', config)
      return
    }
    if (submit.disabled) return
    const selectedPatch = patch?.files?.[0]
    if (
      patch &&
      (!selectedPatch ||
        !/\.bps$/i.test(selectedPatch.name) ||
        selectedPatch.size > maxPatchBytes(config.maxRomSizeKB * 1024))
    ) {
      showError(
        status,
        `Choose a .bps patch up to ${formatBytes(maxPatchBytes(config.maxRomSizeKB * 1024))}.`,
        config,
      )
      return
    }
    const selection = picked
    submit.disabled = true
    void upload(
      postId,
      selection,
      selectedPatch,
      cover.selected(),
      {
        sourceUrl: sourceUrl.value,
        colourMode: colour.value as ColourMode,
      },
      status,
      config,
    )
      .catch(() =>
        showError(
          status,
          'Could not read or send the files. Please try again.',
          config,
        ),
      )
      .finally(() => {
        submit.disabled = false
      })
  })

  root.append(form)
}

function renderFileInfo(
  target: HTMLElement,
  picked: Picked,
  config: UploadConfigRsp,
): void {
  const {bytes, header, file} = picked
  const warnings: string[] = []
  const maxBytes = config.maxRomSizeKB * 1024
  if (!/\.gbc?$/i.test(file.name))
    warnings.push('The file must end in .gb or .gbc.')
  if (bytes.length < minRomSize || bytes.length > maxBytes)
    warnings.push(`Size must be between 32 KB and ${formatBytes(maxBytes)}.`)
  if (!header?.logoOk)
    warnings.push('This does not look like a Game Boy cartridge image.')
  else {
    if (header.headerChecksum !== header.computedHeaderChecksum)
      warnings.push(
        'The header checksum is wrong (fix it with rgbfix -v or your toolchain).',
      )
    if (header.declaredRomSize !== bytes.length)
      warnings.push('The header ROM size does not match the file size.')
  }

  const kind = header
    ? isCgbOnly(header.cgbFlag)
      ? 'Game Boy Color only'
      : isCgbAware(header.cgbFlag)
        ? 'Game Boy + Color enhanced'
        : 'Original Game Boy'
    : ''
  append(
    target,
    el(
      'p',
      {class: 'muted small'},
      `${file.name} · ${formatBytes(bytes.length)}`,
      header?.logoOk
        ? ` · "${header.title}" · ${kind} · ${cartTypes.get(header.cartType)?.name ?? 'unknown cartridge'}`
        : '',
    ),
    ...warnings.map(w => el('p', {class: 'error small'}, w)),
  )
}

function showError(
  target: HTMLElement,
  message: string,
  config: UploadConfigRsp,
  extra?: {code?: string; existingPostUrl?: string | undefined},
): void {
  clear(target)
  append(
    target,
    el('p', {class: 'error', role: 'alert'}, message),
    extra?.existingPostUrl
      ? el(
          'button',
          {
            type: 'button',
            on: {click: () => navigateTo(extra.existingPostUrl ?? '')},
          },
          'Open the existing post',
        )
      : null,
    extra?.code?.startsWith('REJECT_')
      ? el(
          'p',
          {class: 'muted small'},
          `Think this is a mistake? Message the mods of r/${config.subredditName}.`,
        )
      : null,
  )
}

async function upload(
  postId: string,
  picked: Picked,
  patch: File | undefined,
  selectedCover: ChosenCover | undefined,
  fields: Pick<UploadReq, 'sourceUrl' | 'colourMode'>,
  status: HTMLElement,
  config: UploadConfigRsp,
): Promise<void> {
  clear(status)
  let cover = selectedCover?.coverDataUrl
  if (!cover && !patch && picked.header?.logoOk) {
    status.append(el('p', {class: 'muted'}, 'Capturing a cover screenshot…'))
    cover = await captureCover(
      picked.bytes,
      fields.colourMode,
      picked.header.cgbFlag,
    )
  }

  clear(status)
  status.append(el('p', {class: 'muted'}, 'Uploading and checking the ROM…'))
  const body: UploadReq = {
    ...fields,
    fileName: picked.file.name,
    sizeBytes: picked.bytes.length,
    romBase64: bytesToBase64(picked.bytes),
    ...(patch
      ? {
          patch: {
            fileName: patch.name,
            base64: bytesToBase64(new Uint8Array(await patch.arrayBuffer())),
          },
        }
      : {}),
    ...(cover && cover.length <= limits.coverMaxChars
      ? {coverDataUrl: cover}
      : {}),
    animation: selectedCover?.animation,
    attested: true,
  }
  const rsp = await submitUpload(postId, body)
  if (!rsp.ok) {
    showError(status, rsp.error.message, config, {
      code: rsp.error.error,
      existingPostUrl: rsp.error.existingPostUrl,
    })
    return
  }
  clear(status)
  status.append(el('p', {class: 'success'}, 'Uploaded! Opening your post…'))
  navigateTo(rsp.data.postUrl)
}

void init()
