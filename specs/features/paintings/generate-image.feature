@ignore @command
Feature: 生成圖片（Paintings）

  使用者於 Paintings 頁面選擇 provider（SiliconFlow / Aihubmix / OpenAI / Zhipu /
  TokenFlux / DMXAPI / OVMS / PPIO 等），輸入 prompt 與參數，呼叫第三方 image API
  生成圖片，存入 Redux paintings slice 與本地 files。

  來源：
    - src/renderer/src/pages/paintings/ (各 provider page)
    - src/renderer/src/store/paintings.ts

  Background:
    Given 使用者已啟用 SiliconFlow provider 並設定 API key
    And Redux paintings.siliconflow_paintings 為空陣列

  Rule: 前置（參數）- prompt 必須非空

    Example: 空 prompt 拒絕
      Given 使用者於 SiliconFlow 頁面
      When 使用者點擊 "生成" 但 prompt 為空
      Then 操作失敗，錯誤為"請輸入 prompt"

  Rule: 前置（參數）- imageSize 必須為合法的 size string

    Example: 非法 size
      When 使用者輸入 prompt="貓"，imageSize="abc123"
      Then 操作失敗，錯誤為"請選擇合法的圖片尺寸"

  Rule: 後置（狀態）- 提交生成請求後 Redux 應新增 painting (status='pending')

    Example: 提交生成
      Given 使用者輸入：
        | prompt        | imageSize  | numImages | seed |
        | 一隻黃色橘貓  | 1024x1024  | 1         |      |
      When 使用者點擊 "生成"
      Then 操作成功
      And Redux paintings.siliconflow_paintings 應新增一筆 status='pending'
      And 應呼叫 SiliconFlow image API

  Rule: 後置（狀態）- 生成成功後 painting.files 應包含生成圖片的 FileMetadata

    Example: 生成成功
      Given 已提交一個 pending painting
      When SiliconFlow API 回傳 base64 / URL 圖片
      Then Cherry 應透過 File_SaveBase64Image / File_Download 儲存圖片
      And painting.status 應變為 'success'
      And painting.files 應包含對應的 FileMetadata 陣列

  Rule: 後置（狀態）- 生成失敗時 painting.status='failed'

    Example: API 回傳 error
      Given 已提交一個 pending painting
      When SiliconFlow API 回傳 401 Unauthorized
      Then painting.status 應變為 'failed'
      # CiC(GAP): error message 是否儲存於 painting？需確認 painting type 結構。

  # CiC(BDY): negativePrompt / seed 隨機化 / num_inference_steps 等進階參數
  #           的 validation 與 default 行為未在此 spec 展開。
