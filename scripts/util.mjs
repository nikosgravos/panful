// Small helpers shared by the Node scripts.

/** Lowercase, accents and punctuation stripped: how names are compared (as the engine's normalize). */
export const normalize = (t) => t.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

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
