import type { Model, SystemProviderId } from '@renderer/types'

/**
 * j7 fork slim-down 預設 model — Ollama placeholder
 *
 * 取代原本指向 cherryai 的 qwenModel，成為 defaultModel[] 4 個 slot 的指向；
 * 用戶若未裝 Ollama，chat 會在呼叫 API 時 graceful fail（toast error），不會 crash。
 */
const ollamaPlaceholderModel: Model = {
  id: 'llama3',
  name: 'Llama 3',
  provider: 'ollama',
  group: 'Llama'
}

export const SYSTEM_MODELS: Record<SystemProviderId | 'defaultModel', Model[]> = {
  defaultModel: [
    // Default assistant model
    ollamaPlaceholderModel,
    // Default topic naming model
    ollamaPlaceholderModel,
    // Default translation model
    ollamaPlaceholderModel,
    // Default quick assistant model
    ollamaPlaceholderModel
  ],
  cherryin: [],
  vertexai: [],
  sophnet: [],
  '302ai': [],
  ph8: [],
  aihubmix: [],
  burncloud: [],
  ovms: [],
  ollama: [],
  lmstudio: [],
  silicon: [],
  ppio: [],
  alayanew: [],
  openai: [
    { id: 'gpt-5.4', provider: 'openai', name: ' GPT 5.4', group: 'gpt-5.4' },
    { id: 'gpt-5.4-pro', provider: 'openai', name: ' GPT 5.4 Pro', group: 'gpt-5.4' },
    { id: 'gpt-5.2', provider: 'openai', name: ' GPT 5.2', group: 'gpt-5.2' },
    { id: 'gpt-5.2-pro', provider: 'openai', name: ' GPT 5.2 Pro', group: 'gpt-5.2' },
    { id: 'gpt-5.1', provider: 'openai', name: ' GPT 5.1', group: 'gpt-5.1' },
    { id: 'gpt-5', provider: 'openai', name: ' GPT 5', group: 'gpt-5' },
    { id: 'gpt-5-pro', provider: 'openai', name: ' GPT 5 Pro', group: 'gpt-5' },
    { id: 'gpt-5-chat', provider: 'openai', name: ' GPT 5 Chat', group: 'gpt-5' },
    { id: 'gpt-image-1', provider: 'openai', name: ' GPT Image 1', group: 'gpt-image' }
  ],
  'azure-openai': [
    {
      id: 'gpt-4o',
      provider: 'azure-openai',
      name: ' GPT-4o',
      group: 'GPT 4o'
    },
    {
      id: 'gpt-4o-mini',
      provider: 'azure-openai',
      name: ' GPT-4o-mini',
      group: 'GPT 4o'
    }
  ],
  gemini: [
    {
      id: 'gemini-2.5-flash',
      provider: 'gemini',
      name: 'Gemini 2.5 Flash',
      group: 'Gemini 2.5'
    },
    {
      id: 'gemini-2.5-pro',
      provider: 'gemini',
      name: 'Gemini 2.5 Pro',
      group: 'Gemini 2.5'
    },
    {
      id: 'gemini-2.5-flash-image-preview',
      provider: 'gemini',
      name: 'Gemini 2.5 Flash Image',
      group: 'Gemini 2.5'
    },
    {
      id: 'gemini-3-pro-image-preview',
      provider: 'gemini',
      name: 'Gemini 3 Pro Image Preview',
      group: 'Gemini 3'
    },
    {
      id: 'gemini-3-pro-preview',
      provider: 'gemini',
      name: 'Gemini 3 Pro Preview',
      group: 'Gemini 3'
    },
    {
      id: 'gemini-3.1-pro-preview',
      provider: 'gemini',
      name: 'Gemini 3.1 Pro Preview',
      group: 'Gemini 3'
    }
  ],
  anthropic: [
    {
      id: 'claude-opus-4-7',
      provider: 'anthropic',
      name: 'Claude Opus 4.7',
      group: 'Claude 4.7'
    },
    {
      id: 'claude-opus-4-6',
      provider: 'anthropic',
      name: 'Claude Opus 4.6',
      group: 'Claude 4.6'
    },
    {
      id: 'claude-sonnet-4-6',
      provider: 'anthropic',
      name: 'Claude Sonnet 4.6',
      group: 'Claude 4.6'
    },
    {
      id: 'claude-sonnet-4-5',
      provider: 'anthropic',
      name: 'Claude Sonnet 4.5',
      group: 'Claude 4.5'
    },
    {
      id: 'claude-haiku-4-5',
      provider: 'anthropic',
      name: 'Claude Haiku 4.5',
      group: 'Claude 4.5'
    },
    {
      id: 'claude-opus-4-5',
      provider: 'anthropic',
      name: 'Claude Opus 4.5',
      group: 'Claude 4.5'
    }
  ],
  deepseek: [],
  together: [],
  ocoolai: [],
  github: [
    {
      id: 'gpt-4o',
      provider: 'github',
      name: 'OpenAI GPT-4o',
      group: 'OpenAI'
    }
  ],
  copilot: [
    {
      id: 'gpt-5-mini',
      provider: 'copilot',
      name: 'gpt-5-mini',
      group: 'copilot'
    }
  ],
  yi: [],
  zhipu: [],
  moonshot: [],
  baichuan: [],
  modelscope: [],
  dashscope: [],
  stepfun: [],
  doubao: [],
  minimax: [],
  'minimax-global': [],
  hyperbolic: [],
  grok: [
    {
      id: 'grok-4.3',
      provider: 'grok',
      name: 'Grok 4.3',
      group: 'Grok'
    },
    {
      id: 'grok-4',
      provider: 'grok',
      name: 'Grok 4',
      group: 'Grok'
    },
    {
      id: 'grok-3',
      provider: 'grok',
      name: 'Grok 3',
      group: 'Grok'
    },
    {
      id: 'grok-3-fast',
      provider: 'grok',
      name: 'Grok 3 Fast',
      group: 'Grok'
    },
    {
      id: 'grok-3-mini',
      provider: 'grok',
      name: 'Grok 3 Mini',
      group: 'Grok'
    },
    {
      id: 'grok-3-mini-fast',
      provider: 'grok',
      name: 'Grok 3 Mini Fast',
      group: 'Grok'
    }
  ],
  mistral: [],
  jina: [],
  fireworks: [],
  hunyuan: [],
  nvidia: [
    {
      id: '01-ai/yi-large',
      provider: 'nvidia',
      name: 'yi-large',
      group: 'Yi'
    },
    {
      id: 'meta/llama-3.1-405b-instruct',
      provider: 'nvidia',
      name: 'llama-3.1-405b-instruct',
      group: 'llama-3.1'
    }
  ],
  openrouter: [],
  groq: [],
  'baidu-cloud': [],
  dmxapi: [],
  perplexity: [],
  infini: [],
  xirang: [],
  'tencent-cloud-ti': [],
  gpustack: [],
  voyageai: [],
  qiniu: [],
  tokenflux: [],
  cephalon: [],
  lanyun: [],
  'new-api': [],
  'aws-bedrock': [],
  poe: [],
  aionly: [],
  longcat: [],
  huggingface: [],
  gateway: [],
  cerebras: [],
  mimo: [],
  zai: []
}
