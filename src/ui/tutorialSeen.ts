// Whether this browser has seen How to play (it opens by itself the first time someone taps Pan).

const KEY = 'panful:tutorial'

export function tutorialSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return true
  }
}

export function markTutorialSeen() {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    // Private mode: it shows again next visit, which is fine.
  }
}
