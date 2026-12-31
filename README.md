# BOKU MAP — 九州の人と店のマップ

BOKU（九州を愉しむマガジン）が取材した、九州のつくり手と店のマップ。

- 県・カテゴリで絞り込み
- 現在地から近い順
- おすすめの店・人のリクエスト受付

公開URL: https://joculator-yy.github.io/boku-map/

## 開発

```bash
npm install
npm run dev
```

掲載データは `src/data.js`。取材が増えたらここに1件足す。

## SNS表示の更新

Threads / Instagram / note の表示は `src/social-data.js` の静的データです。公式アカウントで確認した内容だけをJSONにし、次で差し替えます。未確認の新着は作りません。

```sh
npm run social:update -- social-input.json
```

入力形式は `scripts/update-social-data.mjs` の冒頭コメントを参照してください。
