import {expect, test} from 'vitest'
import {FILES, mixFor, type Track} from './mix'
import type {Kind} from './kind'

const KINDS: Kind[] = ['sunny', 'cloudy', 'drizzle', 'rain', 'heavy', 'storm', 'fog', 'night', 'cloudynight']

test('mix matches the approved prototype verbatim', () => {
  expect(KINDS.map(k => [k, mixFor(k)])).toEqual([
    ['sunny', {birds: 0.7}], ['cloudy', {wind: 0.35, birds: 0.2}], ['drizzle', {rain: 0.3, wind: 0.15}], ['rain', {rain: 0.6}],
    ['heavy', {rain: 1, wind: 0.25}], ['storm', {storm: 0.8, rain: 0.5, wind: 0.35}], ['fog', {wind: 0.3}],
    ['night', {crickets: 0.7}], ['cloudynight', {crickets: 0.4, wind: 0.2}],
  ])
})

test('every kind is audible and every volume is in (0, 1]', () => {
  for (const k of KINDS) {
    const v = Object.values(mixFor(k))
    expect(v.length).toBeGreaterThan(0)
    for (const x of v) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThanOrEqual(1) }
  }
})

test('every file track used by a kind has a file', () => {
  for (const k of KINDS) for (const t of Object.keys(mixFor(k)) as Track[]) if (t !== 'wind') expect(FILES[t]).toMatch(/^\/sounds\/\w+\.mp3$/)
})
