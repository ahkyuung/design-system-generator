import { describe, expect, it } from 'vitest'

import packageJson from '../package.json'
import { GENERATOR_MAJOR } from './index'

describe('GENERATOR_MAJOR (API-02)', () => {
  it('package.json version의 주 버전과 같다', () => {
    const [major] = packageJson.version.split('.')

    const packageMajor = Number(major)

    expect(GENERATOR_MAJOR).toBe(packageMajor)
  })
})
