import type { PreprocessProvider } from '@types'

import type BasePreprocessProvider from './BasePreprocessProvider'
import DefaultPreprocessProvider from './DefaultPreprocessProvider'
import MistralPreprocessProvider from './MistralPreprocessProvider'

export default class PreprocessProviderFactory {
  static create(provider: PreprocessProvider, _userId?: string): BasePreprocessProvider {
    switch (provider.id) {
      case 'mistral':
        return new MistralPreprocessProvider(provider)
      default:
        return new DefaultPreprocessProvider(provider)
    }
  }
}
