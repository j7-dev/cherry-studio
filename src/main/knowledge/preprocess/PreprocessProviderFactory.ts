import type { PreprocessProvider } from '@types'

import type BasePreprocessProvider from './BasePreprocessProvider'
import DefaultPreprocessProvider from './DefaultPreprocessProvider'
import MistralPreprocessProvider from './MistralPreprocessProvider'
import PaddleocrPreprocessProvider from './PaddleocrPreprocessProvider'

export default class PreprocessProviderFactory {
  static create(provider: PreprocessProvider, userId?: string): BasePreprocessProvider {
    switch (provider.id) {
      case 'mistral':
        return new MistralPreprocessProvider(provider)
      case 'paddleocr':
        return new PaddleocrPreprocessProvider(provider, userId)
      default:
        return new DefaultPreprocessProvider(provider)
    }
  }
}
