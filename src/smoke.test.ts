import { expect, test } from 'vitest'

test('indexedDB is available in the test environment', () => {
  expect(globalThis.indexedDB).toBeDefined()
})
