/** Weather "kind": one value shared by the page scene, the sound mix, card art and labels. */
export type Kind = 'sunny' | 'cloudy' | 'drizzle' | 'rain' | 'heavy' | 'storm' | 'fog' | 'night' | 'cloudynight'

const isSnow = (c: number) => (c >= 71 && c <= 77) || c === 85 || c === 86
const isHeavy = (c: number) => c === 63 || c === 65 || c === 67 || c === 81 || c === 82

/** Map an Open-Meteo WMO weather code and is_day flag to a Kind. */
export function kindOf(code: number, isDay: number | boolean): Kind {
  const day = !!isDay
  if (code >= 95) return 'storm'
  if (isHeavy(code)) return 'heavy'
  if (code === 61 || code === 66 || code === 80) return 'rain'
  if (code >= 51 && code <= 57) return 'drizzle'
  if (code === 45 || code === 48) return 'fog'
  if (code <= 1) return day ? 'sunny' : 'night'
  return day ? 'cloudy' : 'cloudynight' // 2, 3, snow and unknown codes
}

/** Vietnamese label for a WMO code; always agrees with kindOf. */
export function labelOf(code: number, isDay: number | boolean): string {
  const day = !!isDay
  if (code >= 95) return 'Dông'
  if (isSnow(code)) return 'Tuyết'
  if (code === 63) return 'Mưa vừa'
  if (isHeavy(code)) return 'Mưa to'
  if (code === 61 || code === 66 || code === 80) return 'Mưa nhẹ'
  if (code >= 51 && code <= 57) return 'Mưa phùn'
  if (code === 45 || code === 48) return 'Sương mù'
  if (code === 0) return day ? 'Trời nắng' : 'Trời quang'
  if (code === 1) return day ? 'Nắng, ít mây' : 'Ít mây'
  if (code === 3) return 'Nhiều mây'
  return 'Có mây'
}
