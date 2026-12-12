import { afterEach, expect, test, vi } from 'vitest'
import { requestPersistentStorage } from './persist'

afterEach(() => {
  vi.unstubAllGlobals()
})

test('returns false when navigator.storage is undefined', async () => {
  vi.stubGlobal('navigator', { ...navigator, storage: undefined })
  expect(await requestPersistentStorage()).toBe(false)
})

test('returns the result of navigator.storage.persist', async () => {
  vi.stubGlobal('navigator', { ...navigator, storage: { persist: () => Promise.resolve(true) } })
  expect(await requestPersistentStorage()).toBe(true)
})

test('returns false when persist throws', async () => {
  vi.stubGlobal('navigator', { ...navigator, storage: { persist: () => Promise.reject(new Error('no')) } })
  expect(await requestPersistentStorage()).toBe(false)
})
