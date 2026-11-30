// Preview a draft puzzle in about a second:  npm run puzzle:try drafts/my-puzzle.json
// Prints the funnel, the share of panners still in, the decoys each filter knocks out, the
// Claim Jumper's trap, the gold answers, the difficulty verdict and freshness.
// (npm run check-puzzles runs the full fairness audit once the puzzle is queued.)

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { scheduled } from './common.mjs'
import { formatPreview, previewDraft } from './preview.mjs'

const file = process.argv[2]
if (!file) throw new Error('usage: npm run puzzle:try <draft.json>')
const draft = JSON.parse(readFileSync(file, 'utf8'))

// Freshness against the puzzles before it: every scheduled one for a draft, or the earlier ones
// for a puzzle already in the schedule.
const self = scheduled().find((p) => resolve(p.file) === resolve(file))
const history = scheduled().filter((p) => (self ? p.date < self.date : true))
const p = previewDraft(draft, history)
console.log(formatPreview(draft, p))
if (p.problems.length) process.exit(1)
