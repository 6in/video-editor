# 🎬 サーバー不要！ブラウザだけで完結する動画編集アプリを作ってみた

ブラウザだけで **画面録画 → マルチトラック編集 → テキスト・矢印・矩形オーバーレイ → カット → クロップ → MP4/GIFエクスポート** まで、ぜんぶできる動画編集アプリを作りました！🎉

サーバーへのアップロードは一切なし。すべての処理がブラウザの中だけで完結します 🌐✨

<!-- TODO: エディタ全体像のスクリーンショット -->
![エディタ全体像](images/01-editor-full.png)

技術スタックは **React 19 + TypeScript + Zustand + FFmpeg.wasm + OPFS + Tailwind CSS + Vite** です。
この記事では、アプリでできることの紹介と、実装で直面した技術的な課題・解決策をお伝えしていきます 💪

---

## 📋 できること一覧

録画から編集、出力まで、ユーザーの体験フローに沿ってご紹介します！

### 🔴 1. 画面録画

ブラウザの `getDisplayMedia` API を使って、画面全体やウィンドウ単位でキャプチャできます 🖥️
録画開始時にマイクのオーディオデバイスを選択できるので、画面の音声とマイク音声をミックスした録画もバッチリです 🎙️

<!-- TODO: 録画セットアップモーダルのスクリーンショット -->
![録画セットアップ](images/02-recording-setup.png)

### 🎞️ 2. マルチトラックタイムライン

録画した動画は、Video / Audio / Overlay（×4）/ Cut の各トラックに配置されます。

- 🔍 **ズーム**: 10〜200% で表示倍率を変更
- 🧲 **スナップ**: クリップの端同士が自動で吸着してピタッと揃います
- ✂️ **トリム**: クリップの左右端をドラッグして開始・終了位置を調整
- ▶️ **再生ヘッド**: ドラッグで任意の位置にシーク
- 🌊 **波形表示**: オーディオトラックに波形を表示（Web Audio API で解析）
- ⌨️ **キーボードショートカット**: Space（再生/停止）、←→（フレーム単位移動）、Delete（削除）

<!-- TODO: タイムラインのスクリーンショット（波形表示含む） -->
![タイムライン](images/03-timeline.png)

### 🎨 3. オーバーレイ（テキスト・矢印・矩形）

動画の上にアノテーションを重ねて表示できます！3種類のオーバーレイに対応しています 🖌️

| 種類 | 設定可能なプロパティ |
|------|---------------------|
| 📝 **テキスト** | フォントサイズ、文字色、縁取り色・太さ、フォントファミリー |
| ➡️ **矢印** | 色、太さ、縁取り色・太さ、始点・終点の自由な配置 |
| ⬜ **矩形** | 枠線色・太さ、塗りつぶし色、角丸 |

すべてのオーバーレイはドラッグで移動、8点のハンドルでリサイズできます。タイムライン上のクリップで表示時間を制御するので、「この3秒間だけテキストを表示する」なんて使い方もお手のもの 👌

<!-- TODO: オーバーレイ編集のGIF -->
![オーバーレイ編集](images/04-overlay-editing.gif)

### ✂️ 4. 非破壊カット編集

動画の不要な部分をカット範囲としてマークすると、再生時もエクスポート時もその区間がスキップされます ⏭️
元の動画データは一切変更しない非破壊編集なので、あとから「やっぱり戻したい！」となっても大丈夫です。タイムライン上では斜線パターンで視覚的に表示されます。

<!-- TODO: カット編集のGIF -->
![カット編集](images/05-cut-editing.gif)

### 🖼️ 5. クロップ（出力範囲選択）

プレビュー画面上にクロップボックスを表示して、出力範囲を指定できます。三分割ガイドラインとサイズ表示付きなので、構図を確認しながらサクッと範囲調整 📐

<!-- TODO: クロップモードのスクリーンショット -->
![クロップ](images/06-crop-mode.png)

### 📦 6. MP4 / GIF エクスポート

編集結果を MP4 または GIF 形式でエクスポートできます！

- 🎬 **MP4**: H.264 + AAC（ultrafast プリセット）
- 🎞️ **GIF**: 10fps、パレット最適化 + Bayer ディザリングで高品質

エクスポート中はプログレスモーダルで進捗をリアルタイム表示 📊
すべての処理は FFmpeg.wasm でブラウザ内完結です。すごい！

<!-- TODO: エクスポートプログレスのスクリーンショット -->
![エクスポート](images/07-export-progress.png)

### 💾 7. プロジェクト管理とオートセーブ

複数のプロジェクトを独立して管理でき、編集データは 2 秒のデバウンス付きで自動保存されます。ブラウザを閉じても、次回アクセス時にそのまま編集を再開できるので安心です 🔄

### ↩️ 8. Undo / Redo

コマンドパターンによる **50 段階** の Undo/Redo に対応。`Cmd+Z` / `Cmd+Shift+Z` でサクサク操作を巻き戻せます 🕰️

---

## 🛠️ 技術スタック

```
React 19 + TypeScript
├── Zustand          … 状態管理（タイムライン、プロジェクト、コマンド履歴）
├── FFmpeg.wasm      … ブラウザ内動画エンコード（WebAssembly）
├── OPFS             … プロジェクトデータの永続化（Origin Private File System）
├── Canvas API       … オーバーレイのリアルタイム描画
├── MediaRecorder    … 画面録画
├── Web Audio API    … オーディオ波形解析
├── Tailwind CSS     … スタイリング
└── Vite             … ビルドツール（カスタムCOOP/COEPミドルウェア付き）
```

モノレポ構成で、3 つのパッケージに分割しています 📦

| パッケージ | 役割 |
|-----------|------|
| `packages/app` | メインのエディタアプリケーション |
| `packages/components` | 再利用可能な UI コンポーネント（タイムライン等） |
| `packages/playground` | Storybook によるコンポーネント開発環境 |

<!-- TODO: アーキテクチャ図 -->
![アーキテクチャ](images/08-architecture.png)

---

## 🔧 技術解説① FFmpeg.wasm によるブラウザ内エンコード

このアプリの核となる技術が **FFmpeg.wasm** です 🌟
C 言語で書かれた FFmpeg を WebAssembly にコンパイルしたもので、ブラウザの中でネイティブと同等のエンコード処理を実行できちゃいます。

### 🔒 SharedArrayBuffer と COOP/COEP

FFmpeg.wasm はマルチスレッド処理のために `SharedArrayBuffer` を使用します。このAPIはセキュリティ上の理由からデフォルトでは無効になっていて、以下の HTTP ヘッダーを設定してあげる必要があります。

- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`

Vite のカスタムプラグインでサクッと対応しました 👇

```typescript
// vite.config.ts
function crossOriginIsolation(): Plugin {
  return {
    name: 'cross-origin-isolation',
    configureServer(server) {
      return () => {
        server.middlewares.use((req, res, next) => {
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
          res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
          next()
        })
      }
    },
  }
}
```

### ♻️ シングルトンロードパターン

FFmpeg.wasm のコア（約 31MB）はロードに時間がかかるので、一度ロードしたインスタンスをキャッシュして使い回します。同時に複数のロードリクエストが来ても、初期化は 1 回だけで済むようにしています 💡

```typescript
let ffmpegInstance: FFmpeg | null = null
let loadingPromise: Promise<void> | null = null

export async function loadFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance) return ffmpegInstance       // キャッシュヒット 🎯
  if (loadingPromise) {
    await loadingPromise                           // 初期化中なら待機 ⏳
    return ffmpegInstance!
  }
  loadingPromise = (async () => {
    const ffmpeg = new FFmpeg()
    const baseURL = `${import.meta.env.BASE_URL}ffmpeg`
    const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript')
    const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm')
    await ffmpeg.load({ coreURL, wasmURL })
    ffmpegInstance = ffmpeg
  })()
  await loadingPromise
  return ffmpegInstance!
}
```

`toBlobURL` でリモートファイルを Blob URL に変換することで、CORS 制約を回避しているのもポイントです ✨

### 🔗 フィルタチェーンの動的構築

エクスポート時は、オーバーレイの種類に応じて FFmpeg のフィルタチェーンを動的に組み立てます。

```
入力動画 → drawtext（テキスト） → drawbox（矩形） → overlay（矢印PNG） → crop → 出力
```

テキストと矩形は FFmpeg のビルトインフィルタ（`drawtext`, `drawbox`）で直接描画します。
一方、矢印は FFmpeg のフィルタだけでは表現しにくいので…🤔

**Canvas API で透過 PNG にレンダリング → FFmpeg の仮想ファイルシステムに書き込み → `overlay` フィルタで合成** という方式を取りました！

```typescript
// 矢印をPNGにレンダリング → FFmpegのVFSに書き込み
const blob = await renderArrowToPNG(overlay, videoWidth, videoHeight)
await ffmpeg.writeFile('arrow0.png', await fetchFile(blob))

// フィルタチェーンで合成
// [0:v]drawtext=...[z0];[z0][1:v]overlay=0:0:enable='between(t,2,5)'[out]
```

各オーバーレイには `enable='between(t,start,end)'` を付与して、指定した時間範囲だけ表示されるようにしています ⏱️

### 🔀 カット編集との連携

カット編集がある場合は、保持区間を `trim` フィルタで切り出して `concat` で結合した後にオーバーレイを適用します。オーバーレイの表示タイミングはカット後のタイムラインに合わせて自動的に再計算されるので、ユーザーは何も気にしなくて OK です 👍

```typescript
// 保持区間のtrim → concat → overlay → crop の順で構築
[0:v]trim=0:5,setpts=PTS-STARTPTS[v0];
[0:v]trim=8:15,setpts=PTS-STARTPTS[v1];
[v0][a0][v1][a1]concat=n=2:v=1:a=1[cv][ca];
[cv]drawtext=...:enable='between(t,1,3)'[out]
```

### 🎞️ GIF エクスポート

GIF 生成では `palettegen` と `paletteuse` の 2 パスエンコードを行い、Bayer ディザリングで品質を確保しています 🎨

```
オーバーレイ適用済み映像 → fps=10 → split → palettegen → paletteuse(bayer) → GIF
```

---

## 🗄️ 技術解説② OPFS によるプロジェクト永続化

### 🤔 なぜ OPFS なのか？

ブラウザのストレージには localStorage、IndexedDB、OPFS（Origin Private File System）がありますが、動画ファイルを扱うなら **OPFS 一択** でした！

| 方式 | 容量制限 | ファイル操作 | 大容量 Blob |
|------|---------|-------------|-----------|
| localStorage | ~5-10 MB 😢 | 文字列のみ | 不可 |
| IndexedDB | 大容量可 | トランザクションベース | 可能 |
| **OPFS** | **大容量可** 🎉 | **ファイルシステム API** | **最適** |

OPFS は `navigator.storage.getDirectory()` でルートハンドルを取得し、ファイルの読み書き・ディレクトリ操作がファイルシステムと同じ感覚で行えます。まるでローカルファイルを扱うような書き心地です ✍️

### 📂 ディレクトリ構成

```
OPFS root/
└── projects/
    └── {projectId}/
        ├── edit-data.json    … タイムライン・オーバーレイ・クロップ情報
        └── recording.webm    … 録画した動画データ
```

### 💻 実装

OPFS のラッパーはとてもシンプルに書けます。

```typescript
let rootHandle: FileSystemDirectoryHandle | null = null

export async function initStorage(): Promise<void> {
  rootHandle = await navigator.storage.getDirectory()
  await rootHandle.getDirectoryHandle('projects', { create: true })
}

export async function saveFile(projectId: string, fileName: string, data: Blob): Promise<void> {
  const projectDir = await getProjectDir(projectId)
  const fileHandle = await projectDir.getFileHandle(fileName, { create: true })
  const writable = await fileHandle.createWritable()
  await writable.write(data)
  await writable.close()
}

export async function readFile(projectId: string, fileName: string): Promise<Blob> {
  const projectDir = await getProjectDir(projectId)
  const fileHandle = await projectDir.getFileHandle(fileName)
  return await fileHandle.getFile()
}
```

### 🔀 ハイブリッド保存戦略

プロジェクトのメタデータ（名前・作成日時など軽量な JSON）は **localStorage** に、大容量のバイナリデータ（録画動画・編集データ）は **OPFS** に保存するハイブリッド方式を採用しています。それぞれの得意分野を活かした構成です 💪

オートセーブは Zustand のコマンド履歴の変更を監視して、2 秒のデバウンスで OPFS に書き込みます。

---

## 📐 技術解説③ 三空間座標系

### 🤯 課題

オーバーレイの座標を扱ううえで、3 つの異なる解像度を考慮しなければなりません。

1. **動画の元解像度**（例: 1920×1080）— FFmpeg エクスポートで使用
2. **プレビューの表示サイズ**（例: 640×360）— Canvas 上での UI 操作
3. **任意の表示サイズ** — レスポンシブ対応でウィンドウサイズが変わる

特定のピクセル座標で保存すると、表示サイズが変わったときに位置がズレてしまいます 😱

### 💡 解決策: ratio 座標（0-1）

すべてのオーバーレイ座標を **0〜1 の比率** で保存することにしました！

```typescript
/** Ratio (0-1) → display pixel */
export function ratioToDisplay(rx: number, ry: number, area: DisplayArea) {
  return {
    x: area.x + rx * area.width,
    y: area.y + ry * area.height,
  }
}

/** Display pixel → ratio (0-1) */
export function displayToRatio(dx: number, dy: number, area: DisplayArea) {
  return {
    x: round6((dx - area.x) / area.width),
    y: round6((dy - area.y) / area.height),
  }
}
```

`DisplayArea` はレターボックス（黒帯）を考慮した動画の実際の表示領域です。これにより…

- 🖥️ **プレビュー**: ratio → display 変換で Canvas 上に描画
- 📦 **エクスポート**: ratio → video 変換（`ratio * videoWidth`）で FFmpeg フィルタのパラメータに
- 📱 **ウィンドウリサイズ**: display 座標が自動再計算されるので、何もしなくて OK！

`round6()` で 6 桁に丸めることで、浮動小数点誤差の蓄積も防いでいます 🛡️

---

## 🎥 技術解説④ ハイブリッドプレビュー

プレビューは `<video>` 要素と `<canvas>` 要素の **2 層構成** です。

```
┌────────────────────────┐
│    <canvas>            │  ← オーバーレイ描画 + インタラクション 🎨
│  ┌──────────────────┐  │
│  │   <video>        │  │  ← 動画再生（背面） ▶️
│  │                  │  │
│  └──────────────────┘  │
└────────────────────────┘
```

- `<video>` が動画のデコード・再生を担当
- `<canvas>` がオーバーレイの描画とマウス操作を担当

再生中にカット領域に差し掛かると、自動的に次の保持区間にシークしてリアルタイムでカットされた再生を実現しています ⏭️
ResizeObserver でコンテナサイズの変化を監視して、アスペクト比を保ったまま動的にリサイズします 📐

---

## ↩️ 技術解説⑤ コマンドパターンによる Undo/Redo

### 📜 Command インターフェース

すべての編集操作は `Command` インターフェースを実装するオブジェクトとして表現されます。

```typescript
interface Command {
  execute(): void   // 実行
  undo(): void      // 取り消し
  redo(): void      // やり直し
  description: string
}
```

### 📚 CommandHistory

履歴管理は最大 50 件のスタックで行います。

```typescript
class CommandHistory {
  private history: Command[] = []
  private currentIndex = -1

  /** コマンドを実行して履歴に追加 */
  execute(command: Command): void {
    command.execute()
    this.push(command)
  }

  /** 状態は既に適用済み。履歴にだけ追加（ドラッグ操作用） */
  record(command: Command): void {
    this.push(command)
  }

  undo(): boolean {
    if (!this.canUndo()) return false
    this.history[this.currentIndex].undo()
    this.currentIndex--
    return true
  }

  redo(): boolean {
    if (!this.canRedo()) return false
    this.currentIndex++
    this.history[this.currentIndex].redo()
    return true
  }
}
```

ここでのポイントは `execute()` と `record()` の使い分けです ☝️

- **`execute()`**: ボタンクリックなどの即時操作に。コマンドを実行しつつ履歴に追加します
- **`record()`**: ドラッグのように操作中にリアルタイムで状態が変わるケースに。ドラッグ完了時に履歴にだけ記録します

---

## 🚀 開発の進め方

開発は **POC → Storybook → プロダクション** のフローで進めました。

1. 🧪 **POC（概念実証）**: まず最小限のコードで技術的に実現可能かを検証。FFmpeg.wasm の動作確認、OPFS への Blob 保存、Canvas 上でのオーバーレイ描画など
2. 📖 **Storybook**: コンポーネントを単体で動作確認できる環境で、タイムラインやオーバーレイエディタの UI を磨く
3. 🏗️ **プロダクション統合**: 検証済みのコンポーネントをメインアプリに統合

pnpm のワークスペース機能でモノレポ管理し、共通コンポーネント（タイムライン等）は `packages/components` として切り出すことで、Storybook での開発とメインアプリへの統合をスムーズに行えるようにしました 🔄

---

## ⚠️ 制限事項と今後

### 現在の制限

- 🌐 **ブラウザ互換性**: SharedArrayBuffer のために COOP/COEP ヘッダーが必須。Chrome / Edge / Firefox は対応済み、Safari は部分的
- 🐢 **エンコード速度**: FFmpeg.wasm はネイティブの約 3〜10 倍遅い。長尺動画では少しお待ちいただくことも…
- 📥 **初回ロードサイズ**: FFmpeg コア（~31MB）+ 日本語フォント（~16MB）のダウンロードが必要
- 🎥 **単一動画ソース**: 複数動画のマルチトラック合成には今のところ非対応

### 🔮 今後の展望

- 🚀 WebGL による描画パフォーマンス最適化
- 🧪 E2E テストの整備
- 🛡️ エラーバウンダリの実装
- ⚡ WebCodecs API への対応検討（より高速なエンコード）

---

## 🎉 まとめ

「FFmpeg ってブラウザで動くの…？🤔」という素朴な疑問からスタートしたプロジェクトですが、作り込んでいくうちに本格的な動画編集アプリになりました！

MediaRecorder、Canvas API、Web Audio API、OPFS、WebAssembly——モダンブラウザが提供する API を組み合わせると、**サーバー不要** でここまでの動画編集体験が実現できます 🌟
データがブラウザの中で完結するので、プライバシーの面でも安心ですね 🔐

ソースコードは GitHub で公開しています。興味のある方はぜひ覗いてみてください！👀

<!-- TODO: GitHubリポジトリへのリンク -->
