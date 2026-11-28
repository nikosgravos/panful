import type { FilterCategory } from '../engine'

/** Labels under the six category icons on the prompt card. */
export const CATEGORY_GRID_LABEL: Record<FilterCategory, string> = {
  body: 'BODY',
  where: 'WHERE',
  diet: 'DIET',
  letters: 'ABC',
  size: 'SIZE',
  claim: 'CLAIM',
}

/** Labels beside the category icon on the assay slip and "Next shake" panel. */
export const CATEGORY_LABEL: Record<FilterCategory, string> = {
  body: 'BODY',
  where: 'WHERE',
  diet: 'DIET',
  letters: 'LETTERS',
  size: 'SIZE',
  claim: 'CLAIM',
}
