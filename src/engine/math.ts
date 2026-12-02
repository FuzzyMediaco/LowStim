import type {Point} from "./schema"
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max,v))
export const round = (n: number, precision = 100) => 0 + Math.round(n*precision)/precision
export const distance = (a: Point, b: Point) => Math.hypot(a[0]-b[0],a[1]-b[1])
export function hash(value: string) {
  let n = 2166136261
  for (const char of value) n = Math.imul(n ^ char.charCodeAt(0), 16777619)
  return n >>> 0
}
export function rng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let n = Math.imul(state ^ state >>> 15, 1 | state)
    n ^= n + Math.imul(n ^ n >>> 7, 61 | n)
    return ((n ^ n >>> 14) >>> 0) / 4294967296
  }
}
export function pick<T>(choices: readonly [T,...T[]] | readonly T[], random: () => number, fallback: T) {
  return choices[Math.floor(random()*choices.length)] ?? fallback
}
