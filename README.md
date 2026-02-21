# 動画編集さん

ブラウザ上で動作する動画編集アプリ。画面録画、テキスト/図形/矢印のオーバーレイ編集、カット編集、MP4/GIF エクスポートに対応。

## 技術スタック

- React 19 / TypeScript / Zustand / Tailwind CSS / Vite
- FFmpeg.wasm（ブラウザ内エンコード）
- OPFS（プロジェクトデータの永続化）

## 前提条件

- Node.js >= 18
- pnpm 10.x（`corepack enable && corepack prepare pnpm@10.20.0`）

## セットアップ

```bash
pnpm install
```

## 開発サーバー起動

```bash
pnpm dev
```

ローカル確認 URL: http://localhost:5174/movie-editor/

## ビルド

```bash
cd packages/app && npx vite build
```

> `tsc -b` は既知の型エラーがあるためスキップし、Vite のみでビルドする。

成果物は `packages/app/dist/` に出力される。

## Storybook

```bash
pnpm storybook
```

http://localhost:6006 で確認。

## プロジェクト構成

```
packages/
  app/          メインアプリケーション
  components/   タイムライン等の共通コンポーネント
  playground/   Storybook
```

## デプロイ

本番デプロイ手順は [deploy-app.md](deploy-app.md) を参照。
