import assert from 'node:assert/strict'
import { test } from 'node:test'
import { askErrorText } from './errorText'

function withStatus(statusCode: number): Error {
  return Object.assign(new Error('request failed'), { statusCode })
}

test('an invalid key points at settings', () => {
  assert.match(askErrorText(withStatus(401)), /API key/)
  assert.match(askErrorText(withStatus(403)), /API key/)
})

test('a wrong endpoint points at the base URL', () => {
  assert.match(askErrorText(withStatus(404)), /Base URL/)
})

test('rate limiting asks the user to wait', () => {
  assert.match(askErrorText(withStatus(429)), /稍等/)
})

test('server failures keep the status for diagnostics', () => {
  assert.match(askErrorText(withStatus(503)), /503/)
})

test('transport failures mention the network', () => {
  assert.match(askErrorText(new Error('fetch failed')), /网络/)
})
