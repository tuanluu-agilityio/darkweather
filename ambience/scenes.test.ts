import {expect, test} from 'vitest'
import {firstFlashDelay, nextFlashDelay, sceneConfig} from './scenes'
import type {Kind} from './kind'

const KINDS: Kind[] = ['sunny', 'cloudy', 'drizzle', 'rain', 'heavy', 'storm', 'fog', 'night', 'cloudynight']

test('heavy rain uses the prototype numbers', () => {
  expect(sceneConfig('heavy', {mobile: false})).toContainEqual({type: 'rain', count: 850, speed: 1250, wind: 180, len: 26, alpha: 1})
})

test('mobile halves every particle count', () => {
  for (const k of KINDS) {
    const wide = sceneConfig(k, {mobile: false}), phone = sceneConfig(k, {mobile: true})
    wide.forEach((l, i) => { if ('count' in l) expect((phone[i] as typeof l).count).toBe(Math.round(l.count / 2)) })
  }
})

test('only storm has lightning', () => {
  for (const k of KINDS) expect(sceneConfig(k, {mobile: false}).some(l => l.type === 'lightning')).toBe(k === 'storm')
})

test('sun and night layers sit on the right kinds', () => {
  expect(sceneConfig('sunny', {mobile: false}).map(l => l.type)).toContain('sun')
  expect(sceneConfig('night', {mobile: false}).map(l => l.type)).toContain('night')
  expect(sceneConfig('cloudynight', {mobile: false}).map(l => l.type)).toContain('night')
})

test('flash spacing keeps well under 3 flashes per second', () => {
  expect(nextFlashDelay(() => 0)).toBeGreaterThanOrEqual(6)
  expect(nextFlashDelay(() => 0.999)).toBeLessThanOrEqual(14)
  expect(firstFlashDelay(() => 0)).toBeGreaterThanOrEqual(3)
  expect(firstFlashDelay(() => 0.999)).toBeLessThanOrEqual(7)
})
