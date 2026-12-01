// Small helpers shared by the Node scripts.

// How names are compared and counted. These mirror normalize, countLetters and countWords in
// src/engine/answers.ts exactly (src/content/sync.test.ts fails if they drift): any script, optional
// accents stripped (decomposed or not), symbol-only names ("$", "÷") kept.

const DIACRITICS = /[\u0300-\u036f\u0483-\u0489\u0591-\u05c7\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g
const caseFold = (t) => t.toLowerCase().normalize('NFKD').replace(DIACRITICS, '').normalize('NFC').toLowerCase().replace(/ς/g, 'σ')

/** Lowercase, accents and punctuation stripped: how names are compared. */
export function normalize(t) {
  const folded = caseFold(t)
  return folded.replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim() || folded.replace(/[\s\p{Cf}\p{Cc}\p{Cs}]+/gu, '')
}

/** A name without a trailing bracketed disambiguation: "The Office (2001)" → "The Office". */
export const bareName = (name) => name.replace(/\s*\([^()]*\)\s*$/, '').trim() || name

/** Letters in a name, any script, ignoring punctuation and a trailing (…): the derived `letters` tag. */
export const countLetters = (name) => [...normalize(bareName(name)).replace(/[^\p{L}]/gu, '')].length

/** Words in a name, a trailing (…) not counted: the derived `words` tag. */
export const countWords = (name) => bareName(name).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

/** Command-line arguments: positionals, `--name value` options and `--flag` switches. */
export function cli(valueOptions = []) {
  const argv = process.argv.slice(2)
  const takesValue = (a) => valueOptions.includes(a.slice(2))
  return {
    pos: argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && takesValue(argv[i - 1]))),
    opt: (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined),
    flag: (n) => argv.includes(`--${n}`),
  }
}
