# 交易所看盤（Android）

玩樂宇宙：楓之谷交易所（rebirth-maple.com）的手機看盤 App。電腦版 `maple_market_viewer.py` 的手機版。

- **關注清單**：盯最低價，跌到目標價以下會在 App 裡提醒並震動（App 開著的時候）
- **搜尋**：打中文或韓文都可以，也能依分類看最新上架
- **明細**：最便宜的掛單、裝備依素質分組比價、近 7 天中位價走勢
- **裝備素質**：點一筆就跳出仿遊戲道具說明的素質面板，潛能依等級上色

## 安裝

1. 用手機打開這個 repo 的 **Releases**，下載最新的 `MarketViewer-1.0.x.apk`
2. 點開下載的檔案。第一次安裝時，Android 會要求允許「這個來源安裝未知的應用程式」，允許即可
3. 之後有新版本一樣下載安裝，會直接蓋過舊版，關注清單會保留

## 怎麼打包

推到 `main` 分支就會自動用 GitHub Actions 打包，並發布到 Releases。也可以在 Actions 頁面手動按 **Run workflow**。

介面原始碼在 `web/`（`index.html`、`app.css`、`logic.js`、`app.js`），打包時 `web/build.py` 會把它們合成一個檔案放到 `app/src/main/assets/index.html`。

## 備註

- App 用交易所的網址當基底載入介面，所以能直接讀網站的公開 API，跟用瀏覽器開網站一樣，不需要登入
- 網站時間戳記固定快 9 小時（把韓國時間當 UTC 存），程式已經扣回台灣時間
- `app/debug.keystore` 是 Android 慣例的 debug 簽章（密碼 `android`），只是為了每次打包簽章一致、可以直接更新，不是機密
- 關掉 App 後不會在背景刷新；要背景通知請用電腦版搭配 Discord
