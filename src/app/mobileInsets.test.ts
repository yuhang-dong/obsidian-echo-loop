import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveMobileInsets } from './mobileInsets'

test('reserves the navbar only while the keyboard is closed', () => {
  assert.deepEqual(resolveMobileInsets({ keyboard: 0, safeArea: 34, navbar: 80 }), {
    keyboard: 0,
    bottom: 80,
  })
})

test('reserves only what the navbar reaches above the keyboard', () => {
  // Obsidian's navbar rides up with the keyboard, so its overlap grows by the
  // keyboard height; only the part above the keyboard still needs room.
  assert.deepEqual(resolveMobileInsets({ keyboard: 333, safeArea: 34, navbar: 405 }), {
    keyboard: 333,
    bottom: 72,
  })
})

test('reserves nothing while typing when the navbar stays under the keyboard', () => {
  assert.deepEqual(resolveMobileInsets({ keyboard: 333, safeArea: 34, navbar: 80 }), {
    keyboard: 333,
    bottom: 0,
  })
})

test('falls back to the home indicator when no navbar covers the view', () => {
  assert.deepEqual(resolveMobileInsets({ keyboard: 0, safeArea: 34, navbar: 0 }), {
    keyboard: 0,
    bottom: 34,
  })
})

test('rounds fractional measurements and never goes negative', () => {
  assert.deepEqual(resolveMobileInsets({ keyboard: 0.4, safeArea: -1, navbar: 63.6 }), {
    keyboard: 0,
    bottom: 64,
  })
})
