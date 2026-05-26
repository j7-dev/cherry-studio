import MistralLogo from '@renderer/assets/images/providers/mistral.png'
import PaddleocrLogo from '@renderer/assets/images/providers/paddleocr.png'
import type { PreprocessProviderId } from '@renderer/types'

export function getPreprocessProviderLogo(providerId: PreprocessProviderId) {
  switch (providerId) {
    case 'mistral':
      return MistralLogo
    case 'paddleocr':
      return PaddleocrLogo
    default:
      return undefined
  }
}

type PreprocessProviderConfig = { websites: { official: string; apiKey: string } }

export const PREPROCESS_PROVIDER_CONFIG: Record<PreprocessProviderId, PreprocessProviderConfig> = {
  mistral: {
    websites: {
      official: 'https://mistral.ai',
      apiKey: 'https://mistral.ai/api-keys'
    }
  },
  paddleocr: {
    websites: {
      official: 'https://aistudio.baidu.com/paddleocr/',
      apiKey: 'https://aistudio.baidu.com/paddleocr/'
    }
  }
}
