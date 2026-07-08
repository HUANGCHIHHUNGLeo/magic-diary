# Magic Diary 魔法日記

寫一句今天的心情，AI 用溫柔的「魔法占卜」口吻回你一段話。單頁 HTML＋一支 serverless function 的極簡小品。

**Live demo**: https://magic-diary-pink.vercel.app

## How it works

- `index.html` — 整個前端（無框架、無 build step）
- `api/diary.js` — 一支 Vercel serverless function，把日記文字（或照片）丟給 OpenAI 生成回應

## Deploy your own

1. Fork 這個 repo
2. 部署到 Vercel
3. 環境變數加 `OPENAI_API_KEY`

就這樣。改 prompt、換模型、換口吻，都在 `api/diary.js` 幾行內。

## Why open source

一人公司實驗中，過程全公開。玩出什麼新花樣歡迎開 issue 交流 — [@LeoAidoAI](https://x.com/LeoAidoAI)

## License

MIT
