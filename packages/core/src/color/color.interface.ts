/** 채널은 0~1. 범위 밖 값은 범위 밖 색 */
export interface IRgb {
  r: number
  g: number
  b: number
}

/** L은 0~1 */
export interface IOklab {
  l: number
  a: number
  b: number
}

/** L은 0~1, C는 0 이상, H는 0 이상 360 미만 (도) */
export interface IOklch {
  l: number
  c: number
  h: number
}
