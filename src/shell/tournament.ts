import type { Result } from '../core/game.ts'
import { store } from '../core/store.ts'
import { builtGames, findGame, isBuilt, loadGame, type GameMeta } from '../registry.ts'
import { h, onTap } from './dom.ts'
import { icon } from './icons.ts'
import { go } from './router.ts'
import { digits } from './scoreboard.ts'
import { Session } from './session.ts'
import { segmented } from './settings.ts'
import { toast } from './toast.ts'

interface Cup {
  games: GameMeta[]
  results: Result['winner'][]
}

const CUP_KEY = 'versus.cup'

/** The tournament of this tab, kept across reloads (phones drop pages in the background). */
function savedCup(): Cup | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CUP_KEY) ?? 'null') as {
      games: string[]
      results: Result['winner'][]
    } | null
    if (!c) return null
    const games = c.games.flatMap((id) => (isBuilt(id) ? (findGame(id) ?? []) : []))
    const results = c.results.filter((r) => r === 0 || r === 1 || r === 'draw')
    if (!games.length || games.length !== c.games.length || results.length > games.length)
      return null
    return { games, results }
  } catch {
    return null
  }
}

let cup: Cup | null = savedCup()

function keep(c: Cup | null): void {
  cup = c
  try {
    if (c)
      sessionStorage.setItem(
        CUP_KEY,
        JSON.stringify({ games: c.games.map((g) => g.id), results: c.results }),
      )
    else sessionStorage.removeItem(CUP_KEY)
  } catch {
    // No storage: the tournament lasts as long as the page.
  }
}

/** A spread of families first, then anything: a tournament should feel varied. */
function draw(n: number): GameMeta[] {
  const pool = builtGames().sort(() => Math.random() - 0.5)
  const out: GameMeta[] = []
  const fams = new Set<string>()
  for (const g of pool) {
    if (out.length < n && !fams.has(g.family)) {
      out.push(g)
      fams.add(g.family)
    }
  }
  for (const g of pool) if (out.length < n && !out.includes(g)) out.push(g)
  return out
}

function tally(c: Cup): [number, number] {
  return [c.results.filter((r) => r === 0).length, c.results.filter((r) => r === 1).length]
}

/** Every game played, or a lead nobody can catch. */
function over(c: Cup): boolean {
  const half = c.games.length / 2
  return c.results.length >= c.games.length || tally(c).some((wins) => wins > half)
}

export function tournament(root: HTMLElement): () => void {
  const page = h('div.screen.page')
  root.append(page)
  let session: Session | null = null
  let length = 5

  const render = () => {
    session?.destroy()
    session = null
    const back = h('button.icon-btn.tile', { 'aria-label': 'Back' }, icon('back'))
    onTap(back, () => {
      // One tap in the corner of a shared phone must not lose the scores: a run
      // that is under way waits here, one that is over makes room for the next.
      if (cup && over(cup)) keep(null)
      go('/')
    })
    const [rn, bn] = store.settings.names
    if (!cup) {
      const start = h(
        'button.btn.big.tile.live',
        { style: { width: '100%' } },
        icon('trophy'),
        'Start',
      )
      onTap(start, () => {
        keep({ games: draw(length), results: [] })
        render()
      })
      page.replaceChildren(
        h('header.page-head', back, h('h1', 'Tournament')),
        h(
          'section.panel',
          h('h2', 'Random games, one champion'),
          h('p', `${rn} and ${bn} play a run of random games. Most wins takes the cup.`),
          h(
            'div.row',
            h('span', 'Games'),
            segmented(
              [
                ['3', '3'],
                ['5', '5'],
                ['7', '7'],
              ],
              String(length) as '5',
              (v) => (length = Number(v)),
              'Number of games',
            ),
          ),
        ),
        start,
      )
      return
    }
    const c = cup
    const at = c.results.length
    const [r, b] = tally(c)
    const done = over(c)
    const list = h(
      'ol.t-list',
      ...c.games.map((g, i) =>
        h(
          `li${i === at && !done ? '.now' : ''}`,
          h('span.g', { 'aria-hidden': 'true' }, g.glyph),
          h('span.grow', g.name),
          c.results[i] === undefined
            ? null
            : h(
                `span.w.${c.results[i] === 'draw' ? 'draw' : c.results[i] === 0 ? 'red' : 'blue'}`,
                {
                  'aria-label':
                    c.results[i] === 'draw'
                      ? 'Draw'
                      : c.results[i] === 0
                        ? `${rn} won`
                        : `${bn} won`,
                },
              ),
        ),
      ),
    )
    const standings = h(
      'div.t-standings',
      h('div.t-team.red', h('div', rn), digits(r)),
      h('div.t-team.blue', h('div', bn), digits(b)),
    )
    if (done) {
      const winner = r === b ? null : r > b ? rn : bn
      const again = h('button.btn.big.tile.live', { style: { width: '100%' } }, 'New tournament')
      onTap(again, () => {
        keep(null)
        render()
      })
      page.replaceChildren(
        h('header.page-head', back, h('h1', 'Tournament')),
        h(
          'div.podium',
          icon('trophy'),
          h(
            'h2.result-title',
            { style: { fontSize: '44px' } },
            winner ? `${winner} takes the cup!` : 'A tie!',
          ),
        ),
        standings,
        list,
        again,
      )
      return
    }
    const next = h(
      'button.btn.big.tile.live',
      { style: { width: '100%' } },
      icon('play'),
      `Play ${c.games[at]?.name ?? ''}`,
    )
    onTap(next, () => void play())
    const drop = h('button.btn.tile.ghost', { style: { width: '100%' } }, 'New tournament')
    onTap(drop, () => {
      keep(null)
      render()
    })
    page.replaceChildren(
      h('header.page-head', back, h('h1', `Game ${at + 1} of ${c.games.length}`)),
      standings,
      list,
      next,
      drop,
    )
  }

  const play = async () => {
    const c = cup
    if (!c || session) return
    const at = c.results.length
    const meta = c.games[at]
    if (!meta) return
    const mod = await loadGame(meta.id).catch(() => null)
    if (!mod) {
      toast('This could not be loaded. Check your connection and try again.')
      return
    }
    if (!page.isConnected || c !== cup || session) return
    page.replaceChildren()
    session = new Session(page, {
      meta,
      factory: mod.default,
      match: mod.match,
      options: mod.options,
      mode: '2p',
      link: null,
      banner: `Game ${at + 1} of ${c.games.length}`,
      // A completed game counts even if someone leaves from its result screen.
      onExit: () => (c.results.length > at ? go('/') : render()),
      onBack: render,
      onResult: (res) => {
        c.results.push(res.winner)
        keep(c)
      },
      onNext: render,
    })
  }

  render()
  return () => session?.destroy()
}
