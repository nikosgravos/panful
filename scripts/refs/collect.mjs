// Saves today's prompts from Krillion and Wonderhop as inspiration for new rounds:
//   npm run refs:collect
//
// It opens each game's public page in a headless browser (Edge or Chrome, whichever is installed),
// reads the prompts the page loads for today, and adds any new ones to
// .claude/skills/panful-puzzle/reference/prompts.md under today's date. Only the prompt text, theme
// and mode are kept, never answers. Run it once a day to grow the list; the skill reads it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { ROOT } from '../puzzles/common.mjs'

const FILE = join(ROOT, '.claude', 'skills', 'panful-puzzle', 'reference', 'prompts.md')
const HEADER = `# Prompts from Krillion and Wonderhop

Daily prompts from two "name a …" games, collected with \`npm run refs:collect\` (newest first). They
are inspiration, not content: Panful rounds turn an everyday prompt with a closed, listable set of
answers into five set sieves. Krillion rewards the rarest answer; Wonderhop's Sky mode the most
common, Abyss the rarest, Past/Future the oldest or newest. Survey-style prompts ("something you'd
miss on vacation") have no closed list and rarely suit Panful; category prompts ("a feline", "a car
brand", "an instrument you blow into") usually do.
`

async function launch() {
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel })
    } catch {
      // try the next browser
    }
  }
  throw new Error('Needs Microsoft Edge or Google Chrome installed.')
}

/** Krillion: the page loads today's seven prompts as JSON. */
async function krillion(browser) {
  const page = await browser.newPage()
  let today = null
  page.on('response', async (r) => {
    if (!r.url().includes('/api/today')) return
    try {
      today = await r.json()
    } catch {
      // not JSON
    }
  })
  await page.goto('https://krillion.io/', { waitUntil: 'load', timeout: 60000 })
  for (let i = 0; i < 30 && !today; i++) await page.waitForTimeout(500)
  await page.close()
  if (!today?.prompts) return null
  return { title: `Krillion #${today.dayNumber}`, date: today.date, rows: today.prompts.map((p) => ({ text: p.text })) }
}

/** Wonderhop: each mode's free rounds load as JSON when the mode is opened. */
async function wonderhop(browser) {
  const page = await browser.newPage()
  const found = new Map()
  let day = null
  const MODES = { ciel: 'Sky', abysses: 'Abyss', temps: 'Past/Future', passe: 'Past', futur: 'Future' }
  page.on('response', async (r) => {
    let j
    try {
      j = await r.json()
    } catch {
      return
    }
    if (!Array.isArray(j?.questions)) return
    day = j.jour ?? day
    for (const q of j.questions) if (q.text?.en) found.set(q.text.en, { text: q.text.en, theme: q.theme, mode: (q.modes ?? []).map((m) => MODES[m] ?? m).join(', ') })
  })
  for (const mode of ['sky', 'abyss', 'past']) {
    await page.goto('https://wonderhop.io/en/', { waitUntil: 'networkidle', timeout: 60000 })
    await page.waitForTimeout(1500)
    try {
      await page.getByText(/^later$/i).first().click({ timeout: 3000 })
    } catch {
      // no name prompt
    }
    try {
      await page.getByText(new RegExp(`^${mode}$`, 'i')).first().click({ timeout: 6000, force: true })
      await page.waitForTimeout(3500)
    } catch {
      console.log(`Wonderhop: couldn't open ${mode}`)
    }
  }
  await page.close()
  if (!found.size) return null
  return { title: `Wonderhop day ${day}`, rows: [...found.values()] }
}

const browser = await launch()
const today = new Date().toISOString().slice(0, 10)
const sections = []
for (const [name, get] of [['Krillion', krillion], ['Wonderhop', wonderhop]]) {
  try {
    const s = await get(browser)
    if (s) sections.push(s)
    else console.log(`${name}: no prompts found (the page may have changed)`)
  } catch (e) {
    console.log(`${name}: ${e.message.split('\n')[0]}`)
  }
}
await browser.close()

const old = existsSync(FILE) ? readFileSync(FILE, 'utf8') : HEADER
const lastCell = (line) => line.split('|').map((c) => c.trim()).filter(Boolean).at(-1)
const known = new Set(old.split('\n').filter((l) => l.startsWith('| ')).map(lastCell))
const blocks = []
let added = 0
for (const s of sections) {
  const fresh = s.rows.filter((r) => !known.has(r.text))
  if (!fresh.length) continue
  added += fresh.length
  const theme = fresh.some((r) => r.mode)
  blocks.push(`## ${s.date ?? today} · ${s.title}\n\n${theme ? '| Mode | Theme | Prompt |\n|---|---|---|' : '| Prompt |\n|---|'}\n${fresh.map((r) => (theme ? `| ${r.mode} | ${r.theme} | ${r.text} |` : `| ${r.text} |`)).join('\n')}\n`)
}
if (!added) {
  console.log('No new prompts.')
} else {
  const at = old.indexOf('\n## ')
  const body = at < 0 ? `${old.trimEnd()}\n\n${blocks.join('\n')}` : `${old.slice(0, at).trimEnd()}\n\n${blocks.join('\n')}\n${old.slice(at + 1)}`
  writeFileSync(FILE, body.endsWith('\n') ? body : `${body}\n`)
  console.log(`Added ${added} prompts to ${FILE}`)
}
