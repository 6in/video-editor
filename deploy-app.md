# 動画編集さん - デプロイ手順

デプロイ先 URL: `https://example.com/movie-editor/`

## 前提条件

- デプロイ先サーバー: Nginx
- ビルド環境: Node.js >= 18, pnpm 10.x

## 1. ビルド

```bash
# pnpm が未導入の場合
corepack enable && corepack prepare pnpm@10.20.0

# ビルド
pnpm install
cd packages/app && npx vite build
```

> `tsc -b` は既知の型エラーがあるためスキップし、Vite のみでビルドする。
> `vite.config.ts` に `base: '/movie-editor/'` が設定済み。

成果物は `packages/app/dist/` に出力される。

## 2. サーバーへ配置

```bash
# 例: rsync でデプロイ
rsync -avz --delete packages/app/dist/ user@server:/var/www/movie-editor/
```

主要な大容量ファイル（git に含まれているため追加ダウンロード不要）:

| パス | サイズ | 用途 |
|------|--------|------|
| `ffmpeg/ffmpeg-core.wasm` | ~31MB | FFmpeg エンジン |
| `fonts/NotoSansJP-Regular.otf` | ~16MB | 日本語フォント（エクスポート用） |

## 3. Nginx 設定

### 必須ヘッダー（COOP/COEP）

FFmpeg.wasm が `SharedArrayBuffer` を使用するため、以下のレスポンスヘッダーが**必須**:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

**例外**: `download.html` は別タブでの blob ダウンロードに使うため、COOP を `same-origin` にすると動作しない。この URL だけヘッダーを上書きする。

### 設定ファイル

既存の server ブロックに以下の location を追加する（または専用の設定ファイルに記述）:

```nginx
# --- /movie-editor/ 動画編集アプリ ---

    location /movie-editor/ {
        alias /var/www/movie-editor/;
        index index.html;

        # COOP/COEP（SharedArrayBuffer に必須）
        add_header Cross-Origin-Opener-Policy "same-origin" always;
        add_header Cross-Origin-Embedder-Policy "require-corp" always;

        # SPA フォールバック
        try_files $uri $uri/ /movie-editor/index.html;
    }

    # download.html は COOP を外す
    location = /movie-editor/download.html {
        alias /var/www/movie-editor/download.html;
        add_header Cross-Origin-Opener-Policy "unsafe-none" always;
        add_header Cross-Origin-Embedder-Policy "require-corp" always;
    }

    # 静的アセットのキャッシュ（Vite のハッシュ付きファイル）
    location /movie-editor/assets/ {
        alias /var/www/movie-editor/assets/;
        expires 1y;
        add_header Cache-Control "public, immutable" always;
        add_header Cross-Origin-Opener-Policy "same-origin" always;
        add_header Cross-Origin-Embedder-Policy "require-corp" always;
    }

    # WASM / フォントのキャッシュ
    location /movie-editor/ffmpeg/ {
        alias /var/www/movie-editor/ffmpeg/;
        expires 30d;
        add_header Cache-Control "public" always;
        add_header Cross-Origin-Opener-Policy "same-origin" always;
        add_header Cross-Origin-Embedder-Policy "require-corp" always;
    }

    location /movie-editor/fonts/ {
        alias /var/www/movie-editor/fonts/;
        expires 30d;
        add_header Cache-Control "public" always;
        add_header Cross-Origin-Opener-Policy "same-origin" always;
        add_header Cross-Origin-Embedder-Policy "require-corp" always;
    }
```

> **注意**: Nginx の `add_header` は location 内で指定すると server レベルのヘッダーが上書きされるため、各 location に COOP/COEP を再記述している。

### WASM の MIME タイプ

`/etc/nginx/mime.types` に `application/wasm wasm;` が含まれていない場合、http ブロックまたは server ブロックに追加:

```nginx
types {
    application/wasm wasm;
}
```

### gzip（server ブロックに追加）

```nginx
gzip on;
gzip_types text/html text/css application/javascript application/json application/wasm;
gzip_min_length 1000;
```

### 反映

```bash
sudo nginx -t          # 設定テスト
sudo systemctl reload nginx
```

## 4. 動作確認

| 確認項目 | 方法 |
|---------|------|
| COOP/COEP ヘッダー | `curl -I https://example.com/movie-editor/` |
| SharedArrayBuffer | DevTools Console で `typeof SharedArrayBuffer` → `"function"` |
| FFmpeg ロード | Network タブで `ffmpeg-core.wasm` が 200 |
| エクスポート | 動画エクスポート → download.html でダウンロード |
| download.html のヘッダー | `curl -I https://example.com/movie-editor/download.html` で COOP が `unsafe-none` |

## 5. 更新時

```bash
# ローカルでビルド → rsync で差分転送
pnpm install && cd packages/app && npx vite build
rsync -avz --delete packages/app/dist/ user@server:/var/www/movie-editor/
```

Nginx の再起動は不要（静的ファイルの差し替えのみ）。
