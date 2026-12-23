import { audio } from '../core/audio.ts'
import type { Difficulty } from '../core/game.ts'
import { forgetRooms, resetScores, save as saveStore, store } from '../core/store.ts'
import { h, modal, onTap } from './dom.ts'
import { icon } from './icons.ts'
import { ui } from './state.ts'
import { toast } from './toast.ts'
import { checkForUpdate } from './updates.ts'

/** Bottom sheet; tap the backdrop or Done to close. */
export function sheet(
  parent: HTMLElement,
  title: string,
  body: Node[],
  onClose?: () => void,
): () => void {
  const close = () => {
    release()
    backdrop.remove()
    onClose?.()
  }
  const done = h('button.btn.ghost.tile', { style: { minHeight: '42px' } }, 'Done')
  onTap(done, close)
  const panel = h(
    'section.sheet',
    { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div.sheet-grip'),
    h('div.sheet-head', h('h2', title), done),
    ...body,
  )
  const backdrop = h('div.backdrop', panel)
  backdrop.addEventListener('pointerup', (e) => {
    if (e.target === backdrop) close()
  })
  parent.append(backdrop)
  const release = modal(panel, backdrop, close)
  return close
}

export function switchEl(
  on: boolean,
  label: string,
  change: (v: boolean) => void,
): HTMLButtonElement {
  const b = h('button.switch', { role: 'switch', 'aria-checked': String(on), 'aria-label': label })
  onTap(b, () => {
    const v = b.getAttribute('aria-checked') !== 'true'
    b.setAttribute('aria-checked', String(v))
    change(v)
  })
  return b
}

export function segmented<T extends string>(
  options: [T, string][],
  value: T,
  change: (v: T) => void,
  label: string,
): HTMLElement {
  const el = h('div.seg', { role: 'group', 'aria-label': label })
  const render = (v: T) =>
    el.replaceChildren(
      ...options.map(([id, text]) => {
        const b = h('button', { 'aria-pressed': String(id === v) }, text)
        onTap(b, () => {
          render(id)
          change(id)
        })
        return b
      }),
    )
  render(value)
  return el
}

const UNSAVED = 'Storage for this site is full or blocked: this change will be lost on reload.'

/** A change the player made here: say so when it cannot be kept. */
function save(): void {
  if (!saveStore()) toast(UNSAVED)
}

export function openSettings(parent: HTMLElement, changed: () => void): void {
  const s = store.settings
  const nameField = (i: 0 | 1) => {
    const f = h('input.field', {
      value: s.names[i],
      maxlength: 12,
      autocomplete: 'off',
      spellcheck: 'false',
      enterkeyhint: 'done',
    })
    // On every key: Done removes the field while it still has the focus, and
    // Safari then never says that it changed.
    f.addEventListener('input', () => {
      s.names[i] = f.value.trim().slice(0, 12) || (i === 0 ? 'Red' : 'Blue')
      save()
    })
    f.addEventListener('change', () => {
      f.value = s.names[i]
    })
    return f
  }
  const reset = h(
    'button.btn.ghost.tile',
    { style: { minHeight: '44px', fontSize: '16px' } },
    icon('refresh'),
    'Reset',
  )
  onTap(reset, () => {
    if (!resetScores()) toast(UNSAVED)
    ui.shownScore = null
    reset.textContent = 'Done'
    reset.setAttribute('disabled', '')
  })
  const version = `v${__APP_VERSION__} · ${__BUILD_ID__}`
  const updateSub = h('span.sub', version)
  const update = h(
    'button.btn.ghost.tile',
    { style: { minHeight: '44px', fontSize: '16px' } },
    icon('refresh'),
    'Update',
  )
  onTap(update, async () => {
    if (update.hasAttribute('disabled')) return
    update.setAttribute('disabled', '')
    update.replaceChildren(h('span.spinner'), 'Checking')
    const r = await checkForUpdate()
    if (r === 'updating') {
      update.replaceChildren(h('span.spinner'), 'Updating')
      return
    }
    updateSub.textContent =
      r === 'latest'
        ? `${version} · up to date`
        : r === 'offline'
          ? 'Offline: try again with a connection'
          : 'Updates come with the installed app'
    update.replaceChildren(icon('refresh'), 'Update')
    update.removeAttribute('disabled')
  })
  sheet(
    parent,
    'Settings',
    [
      h(
        'div.names',
        h('label.red-l', 'Red player', nameField(0)),
        h('label.blue-l', 'Blue player', nameField(1)),
      ),
      h(
        'div.row',
        h('span', 'Sound'),
        switchEl(s.sound, 'Sound', (v) => {
          s.sound = v
          audio.enabled = v
          if (v) audio.play('pop')
          save()
        }),
      ),
      h(
        'div.row',
        h('span', 'Vibration', h('span.sub', 'Where the phone supports it')),
        switchEl(s.haptics, 'Vibration', (v) => {
          s.haptics = v
          save()
        }),
      ),
      h(
        'div.row',
        h('span', 'Computer'),
        segmented<Difficulty>(
          [
            ['easy', 'Easy'],
            ['normal', 'Normal'],
            ['hard', 'Hard'],
          ],
          s.difficulty,
          (v) => {
            s.difficulty = v
            save()
          },
          'Computer difficulty',
        ),
      ),
      h(
        'div.row',
        h('span', 'Scoreboard', h('span.sub', `Red ${store.score[0]} · Blue ${store.score[1]}`)),
        reset,
      ),
      h(
        'div.row',
        h('span', 'Remember rooms', h('span.sub', 'Rooms you created or joined, in Play online')),
        switchEl(s.rememberRooms, 'Remember rooms', (v) => {
          s.rememberRooms = v
          if (!v) forgetRooms()
          save()
        }),
      ),
      h('div.row', h('span', 'App version', updateSub), update),
      h(
        'p.fine',
        'versus is free and works offline. No ads, no accounts, no tracking: scores, names and recent rooms stay on this phone. Online play connects the two phones directly. ',
        h(
          'a',
          { href: 'https://github.com/maxgfr/versus', target: '_blank', rel: 'noopener' },
          'Source code',
        ),
        ' · MIT licence · ',
        h('a', { href: 'about/', target: '_blank', rel: 'noopener' }, 'About versus'),
      ),
    ],
    changed,
  )
}
