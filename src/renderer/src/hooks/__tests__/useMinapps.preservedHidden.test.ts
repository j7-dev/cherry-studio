import { configureStore } from '@reduxjs/toolkit'
import minAppsReducer, { setPinnedMinApps } from '@renderer/store/minapps'
import type { MinAppType } from '@renderer/types'
import { describe, expect, it } from 'vitest'

// Test fixture factory
const createApp = (id: string, overrides?: Partial<MinAppType>): MinAppType => ({
  id,
  name: id,
  url: `https://${id}.example.com`,
  logo: `logo-${id}`,
  ...overrides
})

describe('setPinnedMinApps — direct list replacement', () => {
  it('should remove an unpinned app without re-append', () => {
    const appA = createApp('openai')
    const appB = createApp('yi')
    const store = configureStore({
      reducer: { minApps: minAppsReducer }
    })

    store.dispatch(setPinnedMinApps([appA, appB]))
    store.dispatch(setPinnedMinApps([appA]))

    const state = store.getState().minApps
    expect(state.pinned.map((a) => a.id)).toEqual(['openai'])
  })

  it('should allow setting an empty pinned list', () => {
    const appA = createApp('openai')
    const appB = createApp('yi')
    const store = configureStore({
      reducer: { minApps: minAppsReducer }
    })

    store.dispatch(setPinnedMinApps([appA, appB]))
    store.dispatch(setPinnedMinApps([]))

    const state = store.getState().minApps
    expect(state.pinned).toEqual([])
  })

  it('should strip logo field from pinned apps', () => {
    const app = createApp('a', { logo: 'logo-a' })
    const store = configureStore({
      reducer: { minApps: minAppsReducer }
    })

    store.dispatch(setPinnedMinApps([app]))

    const state = store.getState().minApps
    expect(state.pinned[0].logo).toBeUndefined()
    expect(state.pinned[0].id).toBe('a')
  })
})
