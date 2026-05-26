@ignore @query
Feature: 列出 Provider 的可用 Models

  使用者切換 Model selector 時，列出當前啟用 Providers 下的所有 models（系統預載 + 抓取 +
  使用者手動添加）。可依 capability（vision / function calling / reasoning）篩選。

  來源：
    - src/renderer/src/config/models.ts (SYSTEM_MODELS)
    - src/renderer/src/store/llm.ts (providers[].models)
    - src/renderer/src/services/ModelService.ts

  Background:
    Given 系統中有以下 providers：
      | id        | enabled | models_json                                        |
      | openai    | true    | [{"id":"gpt-4o","name":"GPT-4o","capabilities":["vision","function_calling"]}, {"id":"gpt-4o-mini","name":"GPT-4o Mini"}] |
      | anthropic | true    | [{"id":"claude-sonnet-4-5","name":"Claude Sonnet 4.5","capabilities":["vision","function_calling","reasoning"]}] |
      | ollama    | false   | [{"id":"llama3.1:8b","name":"Llama 3.1 8B"}] |

  Rule: 後置（回應）- 列表只包含 enabled Providers 的 models

    Example: 列出所有可用 models
      Given 使用者開啟 Model selector
      When 使用者展開列表
      Then 查詢結果應包含：
        | provider  | model_id          |
        | openai    | gpt-4o            |
        | openai    | gpt-4o-mini       |
        | anthropic | claude-sonnet-4-5 |
      And 查詢結果不應包含 ollama:llama3.1:8b（provider disabled）

  Rule: 後置（回應）- 依 capability=vision 篩選只回傳支援 vision 的 models

    Example: 篩選 vision 模型
      When 使用者篩選 capabilities=vision
      Then 查詢結果應包含：
        | model_id          |
        | gpt-4o            |
        | claude-sonnet-4-5 |
      And 查詢結果不應包含 gpt-4o-mini
