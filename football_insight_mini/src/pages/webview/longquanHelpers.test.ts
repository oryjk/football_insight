import { describe, expect, test } from 'bun:test'
import { buildLongquanUrl, resolveLongquanUrl } from './longquanHelpers'

describe('longquan webview code', () => {
  const base = 'https://match.oryjk.cn/gta-lq/'
  test('logged in adds only the ticket', async () => {
    expect(await resolveLongquanUrl(base, true, async () => ({ code: 'abc' })))
      .toBe(`${base}?app=football&ticket=abc`)
    expect(buildLongquanUrl(base, 'a&b')).toBe(`${base}?app=football&ticket=a%26b`)
  })
  test('guest does not request a ticket', async () => {
    let calls = 0
    expect(await resolveLongquanUrl(base, false, async () => { calls++; return { code: 'abc' } }))
      .toBe(`${base}?app=football`)
    expect(calls).toBe(0)
  })
  test('issuance failure falls back', async () => {
    expect(await resolveLongquanUrl(base, true, async () => { throw new Error('offline') }))
      .toBe(`${base}?app=football`)
  })
  test('retry requests a fresh ticket', async () => {
    let calls = 0
    const issue = async () => ({ code: String(++calls) })
    expect(await resolveLongquanUrl(base, true, issue)).toBe(`${base}?app=football&ticket=1`)
    expect(await resolveLongquanUrl(base, true, issue)).toBe(`${base}?app=football&ticket=2`)
  })
})
