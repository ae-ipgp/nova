import { beforeEach, describe, expect, it } from 'vitest'
import { isStaleBuildError, reloadForNewBuild } from '@/lib/stale-build'

describe('stale build recovery', () => {
  beforeEach(() => sessionStorage.clear())
  it('recognises a missing script file after a release', () => {
    expect(isStaleBuildError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js'))).toBe(true)
    expect(isStaleBuildError(new Error('Importing a module script failed.'))).toBe(true)
    expect(isStaleBuildError(new Error('Network error'))).toBe(false)
  })
  it('does not reload twice within 30 seconds (no loops)', async () => {
    sessionStorage.setItem('nova.staleReload', String(Date.now()))
    expect(await reloadForNewBuild()).toBe(false)
  })
})
