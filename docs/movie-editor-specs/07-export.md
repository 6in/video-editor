# 7. エクスポート

録画した映像にオーバーレイやカットを適用し、MP4またはGIFとして出力する機能。
FFmpeg.wasmをブラウザ上で実行することでサーバーレスなエクスポートを実現。

## 7.1 概要

```
入力: WebM録画 + オーバーレイ + カット領域
            ↓
     FFmpeg.wasm 処理
            ↓
出力: MP4（H.264 + AAC） / GIF（パレット最適化）
```

### 対応フォーマット

| フォーマット | コーデック | 用途 |
|-------------|----------|------|
| MP4 | H.264 (libx264) + AAC | 高品質な映像配布 |
| GIF | パレット最適化 | 軽量なプレビュー共有 |

## 7.2 FFmpeg.wasmの初期化

### シングルトンパターン

```typescript
let ffmpegInstance: FFmpeg | null = null

async function loadFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance) return ffmpegInstance  // キャッシュ済み

  const baseURL = `${import.meta.env.BASE_URL}ffmpeg`
  const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript')
  const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm')

  await ffmpeg.load({ coreURL, wasmURL })
  ffmpegInstance = ffmpeg
  return ffmpeg
}
```

- `toBlobURL()` でCORS対応（Worker内での読み込み）
- 初回ロード後はインスタンスを再利用
- アセットは `/public/ffmpeg/` から提供

**ソース**: `packages/app/src/lib/ffmpeg/index.ts`

## 7.3 MP4エクスポートパイプライン

### 処理フロー

```
1. FFmpegの仮想ファイルシステム（VFS）にファイルを書き込み
   ├─ input.webm    ← 録画Blob
   ├─ font.ttf      ← NotoSansJP-Regular.otf（テキストオーバーレイ時）
   └─ arrow0.png... ← 矢印オーバーレイのレンダリング結果

2. フィルターチェーンの構築
   ├─ カット領域なし → buildFFmpegArgs()
   └─ カット領域あり → buildCutArgs()

3. FFmpeg実行
   ffmpeg -i input.webm [filters] -c:v libx264 -preset ultrafast -c:a aac output.mp4

4. 出力ファイルの読み取り → Blobとして返却
```

### エンコード設定

| パラメータ | 値 |
|-----------|-----|
| 映像コーデック | libx264 |
| プリセット | ultrafast |
| 音声コーデック | aac |
| 出力形式 | MP4 |

## 7.4 フィルターチェーン

### テキストオーバーレイ

```
drawtext=fontfile=font.ttf
  :text='表示テキスト'
  :fontsize=<fontSize * videoWidth>
  :fontcolor=<0xRRGGBBAA>
  :borderw=<strokeWidth * videoWidth>
  :bordercolor=<0xRRGGBBAA>
  :x=<centerX>-text_w/2
  :y=<centerY>-text_h/2
  :enable='between(t,<start>,<end>)'
```

- 座標は**ビデオ座標空間（比率）からピクセルに変換**
- `text_w/2`, `text_h/2` でテキスト中央揃え
- `enable='between(t,...)'` で表示期間を制御

### 矩形オーバーレイ

```
# 塗りつぶし（fillColorがある場合）
drawbox=x=<px>:y=<py>:w=<px>:h=<px>
  :color=<fillColor>:t=fill
  :enable='between(t,<start>,<end>)'

# 枠線
drawbox=x=<px>:y=<py>:w=<px>:h=<px>
  :color=<strokeColor>:t=<strokeWidth>
  :enable='between(t,<start>,<end>)'
```

- 塗りつぶしと枠線は別々のdrawboxフィルターで重ねる

### 矢印オーバーレイ

矢印はFFmpegの描画フィルターでは表現が難しいため、**Canvas APIでPNGにレンダリング**してからoverlayフィルターで合成する。

```
1. Canvas APIで矢印をPNGに描画
   ├─ ビデオ解像度と同サイズのキャンバス
   ├─ 始点→終点の線 + 矢印ヘッド（三角形）
   └─ オプション: 縁取り（太い線を先に描画）

2. PNG → FFmpeg VFSに書き込み（arrow0.png, arrow1.png, ...）

3. overlayフィルターで合成
   [base][1:v]overlay=0:0:enable='between(t,<start>,<end>)'
```

### フィルター構成の分岐

| 条件 | フィルター方式 |
|------|-------------|
| 矢印なし | `-vf` （シンプルフィルター） |
| 矢印あり | `-filter_complex` （入力ストリームの合成が必要） |

## 7.5 カット領域の処理

カット領域がある場合、映像のトリミング→結合→オーバーレイ適用を単一の `filter_complex` で処理する。

### 処理フロー

```
入力映像: [0:00 ──── 5:00 ──── 10:00 ──── 15:00 ──── 20:00]
カット:            [cut: 5-10]           [cut: 15-18]

保持区間: [0:00-5:00] [10:00-15:00] [18:00-20:00]
```

### フィルターチェーン

```
# 1. 各保持区間をトリミング
[0:v]trim=0:5,setpts=PTS-STARTPTS[v0]
[0:a]atrim=0:5,asetpts=PTS-STARTPTS[a0]
[0:v]trim=10:15,setpts=PTS-STARTPTS[v1]
[0:a]atrim=10:15,asetpts=PTS-STARTPTS[a1]
[0:v]trim=18:20,setpts=PTS-STARTPTS[v2]
[0:a]atrim=18:20,asetpts=PTS-STARTPTS[a2]

# 2. 結合
[v0][a0][v1][a1][v2][a2]concat=n=3:v=1:a=1[cv][ca]

# 3. 結合後の映像にオーバーレイを適用（タイミング調整済み）
[cv]drawtext=...enable='between(t,<adjusted_start>,<adjusted_end>)'[out]
```

### オーバーレイのタイミング調整

カットによって映像の時間軸が変わるため、オーバーレイの表示時間を再計算する。

```typescript
getAdjustedTiming(origStart, origEnd, cutRegions, duration)
// → { start: adjustedStart, end: adjustedEnd } | null
```

- カット領域内に完全に含まれるオーバーレイ → `null`（スキップ）
- カット領域をまたぐオーバーレイ → 表示範囲をトリミング＋時間オフセット調整

## 7.6 GIFエクスポート

### パレット最適化

GIFの256色制限に対応するため、2パス方式でパレットを生成。

```
# フィルターチェーン
fps=<fps>,split[s0][s1];
[s0]palettegen=stats_mode=diff[p];
[s1][p]paletteuse=dither=bayer:bayer_scale=5
```

| パラメータ | 値 | 説明 |
|-----------|-----|------|
| fps | 10 | フレームレート（デフォルト） |
| stats_mode | diff | フレーム間差分でパレット最適化 |
| dither | bayer | ベイヤーディザリング |
| bayer_scale | 5 | ディザ強度 |

### MP4フィルターとの統合

GIF用フィルターはMP4フィルターの出力にパレット処理を追加する形で構成。

```
[MP4フィルターチェーン] → fps → split → palettegen + paletteuse → output.gif
```

## 7.7 色変換

CSSカラー値をFFmpegのカラーフォーマットに変換する。

### 対応フォーマット

| CSS入力 | FFmpeg出力 |
|---------|-----------|
| `#ffffff` | `0xffffff` |
| `#ff0000ff` | `0xff0000ff` |
| `rgb(255, 0, 0)` | `0xff0000ff` |
| `rgba(255, 0, 0, 0.5)` | `0xff000080` |

```typescript
function cssColorToFFmpeg(color: string): string
```

## 7.8 フォント

### 使用フォント

| フォント | ファイル | 用途 |
|---------|---------|------|
| Noto Sans JP Regular | `NotoSansJP-Regular.otf` | テキストオーバーレイ（日本語対応） |

- テキストオーバーレイが存在する場合のみロード
- `import.meta.env.BASE_URL` を使用してパス解決

## 7.9 進捗表示

### ExportButtonコンポーネント

エクスポートの進捗をUIに反映する。

| フェーズ | 進捗範囲 | 説明 |
|---------|---------|------|
| 初期化 | 0-20% | FFmpegロード、ファイル書き込み |
| エンコード | 20-95% | FFmpegの`progress`イベントをマッピング |
| 完了 | 95-100% | 出力ファイル読み取り、ダウンロード |

```typescript
ffmpeg.on('progress', ({ progress }) => {
  onProgress?.(20 + progress * 75)  // 20-95%にマッピング
})
```

**ソース**:
- `packages/app/src/lib/export/index.ts`
- `packages/app/src/components/ExportButton.tsx`
