import {describe, expect, test} from 'vitest'
import {kindOf, labelOf, type Kind} from './kind'

const DAY: [number, Kind][] = [
  [0, 'sunny'], [1, 'sunny'], [2, 'cloudy'], [3, 'cloudy'], [45, 'fog'], [48, 'fog'],
  [51, 'drizzle'], [53, 'drizzle'], [55, 'drizzle'], [56, 'drizzle'], [57, 'drizzle'],
  [61, 'rain'], [66, 'rain'], [80, 'rain'], [63, 'heavy'], [65, 'heavy'], [67, 'heavy'], [81, 'heavy'], [82, 'heavy'],
  [71, 'cloudy'], [73, 'cloudy'], [75, 'cloudy'], [77, 'cloudy'], [85, 'cloudy'], [86, 'cloudy'],
  [95, 'storm'], [96, 'storm'], [99, 'storm'],
]
const NIGHT: [number, Kind][] = [[0, 'night'], [1, 'night'], [2, 'cloudynight'], [3, 'cloudynight'], [48, 'fog'], [63, 'heavy'], [61, 'rain'], [95, 'storm']]

describe('kindOf', () => {
  test.each(DAY)('day code %i -> %s', (c, k) => expect(kindOf(c, 1)).toBe(k))
  test.each(NIGHT)('night code %i -> %s', (c, k) => expect(kindOf(c, 0)).toBe(k))
  test('accepts booleans for is_day', () => { expect(kindOf(1, true)).toBe('sunny'); expect(kindOf(1, false)).toBe('night') })
  test('unknown code falls back to cloudy', () => expect(kindOf(4, 1)).toBe('cloudy'))
})

describe('labelOf', () => {
  test.each([
    [0, 1, 'Trời nắng'], [0, 0, 'Trời quang'], [1, 1, 'Nắng, ít mây'], [1, 0, 'Ít mây'], [2, 1, 'Có mây'], [3, 0, 'Nhiều mây'],
    [45, 1, 'Sương mù'], [48, 0, 'Sương mù'], [51, 1, 'Mưa phùn'], [57, 1, 'Mưa phùn'], [61, 1, 'Mưa nhẹ'], [66, 1, 'Mưa nhẹ'], [80, 0, 'Mưa nhẹ'],
    [63, 1, 'Mưa vừa'], [65, 1, 'Mưa to'], [67, 1, 'Mưa to'], [81, 1, 'Mưa to'], [82, 1, 'Mưa to'], [73, 1, 'Tuyết'], [86, 1, 'Tuyết'], [95, 1, 'Dông'], [99, 0, 'Dông'],
  ])('code %i day %i -> %s', (c, d, l) => expect(labelOf(c, d)).toBe(l))
  test('unknown code reads as cloudy', () => expect(labelOf(4, 1)).toBe('Có mây'))
})

test('labels and kinds never disagree', () => {
  for (let c = 0; c < 100; c++) for (const d of [0, 1]) {
    const l = labelOf(c, d), k = kindOf(c, d)
    if (/Mưa/.test(l)) expect(['drizzle', 'rain', 'heavy']).toContain(k)
    if (/^(Nắng|Trời nắng)/.test(l)) expect(k).toBe('sunny')
    if (l === 'Dông') expect(k).toBe('storm')
  }
})
