import { describe, expect, it } from 'vitest'
import { PUZZLES, POOL_IDS } from './index'
import { packPool, tagsInUse, unpackPool, type PoolAnswer } from './slim'

const raw = import.meta.glob<{ answers: PoolAnswer[] }>('./pools/*.json', { import: 'default' })

describe('packed answer lists (what players download)', () => {
  const use = tagsInUse(PUZZLES)

  it.each(POOL_IDS.filter((id) => use.has(id)))('%s comes back exactly, with every fact its puzzles use', async (id) => {
    const { answers } = await raw[`./pools/${id}.json`]()
    const tags = use.get(id)!
    const back = unpackPool(JSON.parse(JSON.stringify(packPool(id, answers, tags))))
    expect(back.length).toBe(answers.length)
    expect(new Set(back.map((a) => a.id)).size).toBe(back.length)
    let wrong = 0
    answers.forEach((a, i) => {
      const b = back[i]
      // (A fact that's null is a missing fact. A tab inside a name becomes a space: it can't be typed anyway.)
      const flat = (s: string) => s.split(String.fromCharCode(9)).join(' ')
      const same = b.name === flat(a.name) && JSON.stringify(b.aliases ?? []) === JSON.stringify((a.aliases ?? []).map(flat)) && Math.abs((b.pop ?? 0) - (a.pop ?? 0)) < 1e-9 && [...tags].every((t) => JSON.stringify(b.tags[t] ?? null) === JSON.stringify(a.tags[t] ?? null))
      if (!same) wrong++
    })
    expect(wrong).toBe(0)
  })

  it('finds the facts a puzzle tests and shows', () => {
    const use = tagsInUse([{ poolId: 'p', filters: [{ test: { tag: 'year' }, receipt: '{answer} is from {country}.' }, { test: { tag: 'letters' } }] }])
    expect([...use.get('p')!]).toEqual(['year', 'country'])
  })
})
