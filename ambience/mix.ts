import type {Kind} from './kind'

export type Track = 'birds' | 'rain' | 'storm' | 'crickets' | 'wind'

/** Recorded CC0 loops. Wind is synthesized, so it has no file. */
export const FILES: Record<Exclude<Track, 'wind'>, string> = {
  birds: '/sounds/birds.mp3', rain: '/sounds/rain.mp3', storm: '/sounds/storm.mp3', crickets: '/sounds/crickets.mp3',
}

const MIX: Record<Kind, Partial<Record<Track, number>>> = {
  sunny: {birds: 0.7}, cloudy: {wind: 0.35, birds: 0.2}, drizzle: {rain: 0.3, wind: 0.15}, rain: {rain: 0.6},
  heavy: {rain: 1, wind: 0.25}, storm: {storm: 0.8, rain: 0.5, wind: 0.35}, fog: {wind: 0.3},
  night: {crickets: 0.7}, cloudynight: {crickets: 0.4, wind: 0.2},
}

/** Volume (0..1) of every track for a kind; missing tracks are silent. */
export const mixFor = (kind: Kind) => MIX[kind]
