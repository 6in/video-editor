# Phase Base - Movie Editor 機能一覧

プロトタイプ `example/MovieEditor/` を参考に、実装すべき機能をPhase別に細分化。

---

## Phase 1: Setup ✅

- [x] Vite + React + TypeScript プロジェクト作成
- [x] pnpm workspace (monorepo) 構成
- [x] 依存パッケージインストール
- [x] ESLint + Prettier 設定
- [x] Tailwind CSS v3 設定
- [x] Storybook セットアップ
- [x] 基本ディレクトリ構造作成
- [x] 型定義 (types/index.ts)
- [x] COOP/COEP ヘッダー設定

---

## Phase 2: Data Layer

### 2.1 State Management (Zustand)
- [ ] `timelineStore` - タイムライン状態
- [ ] `projectStore` - プロジェクト管理
- [ ] `uiStore` - UI状態（選択、ズーム等）

### 2.2 Storage (OPFS)
- [ ] `lib/opfs/index.ts` - OPFS初期化・基本操作
- [ ] `lib/storage/project-store.ts` - プロジェクト保存/読込
- [ ] メディアファイル保存/取得

---

## Phase 3: Timeline

### 3.1 Timeline Structure
- [ ] `TimeRuler` - 時間ルーラー
- [ ] `TrackList` - トラックリスト
- [ ] `TrackHeader` - トラックヘッダー（名前、ミュート、可視性）
- [ ] `TrackLane` - トラックレーン（クリップ配置エリア）

### 3.2 Clip Management
- [ ] `Clip` - クリップコンポーネント
- [ ] クリップ選択
- [ ] クリップ移動（時間軸）
- [ ] クリップ移動（トラック間）
- [ ] クリップトリミング（開始/終了）
- [ ] クリップ分割
- [ ] クリップ削除

### 3.3 Playhead
- [ ] `Playhead` - 再生ヘッド
- [ ] ドラッグでシーク
- [ ] スナップ機能

### 3.4 Zoom & Scroll
- [ ] ズームイン/アウト (Alt + Wheel)
- [ ] 水平スクロール
- [ ] Fit to Screen

---

## Phase 4: Drag & Drop (dnd-kit)

### 4.1 Clip DnD
- [ ] クリップドラッグ開始
- [ ] ドラッグ中のプレビュー
- [ ] ドロップ時の位置確定
- [ ] トラック間移動 (Shift + ドラッグ)

### 4.2 Snap
- [ ] クリップ端へのスナップ
- [ ] プレイヘッドへのスナップ
- [ ] スナップライン表示

---

## Phase 5: Preview

### 5.1 Canvas Preview
- [ ] `CanvasPreview` - Canvas描画コンポーネント
- [ ] ビデオフレーム描画
- [ ] requestAnimationFrame ループ
- [ ] 再生/一時停止

### 5.2 Video Loading
- [ ] ビデオ要素管理 (Map)
- [ ] Blob URL生成
- [ ] シーク処理

---

## Phase 6: Overlay Editing

### 6.1 Overlay Types
- [ ] `TextOverlay` - テキスト
- [ ] `ArrowOverlay` - 矢印
- [ ] `RectOverlay` - 矩形

### 6.2 Overlay Interaction
- [ ] キャンバス上での選択
- [ ] ドラッグ移動
- [ ] リサイズハンドル
- [ ] ダブルクリックでテキスト編集

### 6.3 Property Panel
- [ ] `PropertyPanel` - プロパティ編集
- [ ] テキスト: 内容、フォントサイズ、色、位置
- [ ] 矢印: 色、太さ、座標
- [ ] 矩形: 線色、太さ、塗り、位置、サイズ

---

## Phase 7: Media Import

### 7.1 Asset Browser
- [ ] `AssetBrowser` - メディア一覧
- [ ] ファイルドラッグ&ドロップ
- [ ] サムネイル表示

### 7.2 Import Flow
- [ ] ファイル選択ダイアログ
- [ ] メタデータ取得（duration, width, height）
- [ ] OPFSへ保存
- [ ] トラックへ追加

---

## Phase 8: Screen Recording

### 8.1 Recorder Core
- [ ] `lib/recorder/index.ts` - Recorder クラス
- [ ] `getDisplayMedia` - 画面キャプチャ
- [ ] `getUserMedia` - マイク入力
- [ ] MediaRecorder での録画

### 8.2 Recorder UI
- [ ] 録画開始/停止ボタン
- [ ] 録画状態表示
- [ ] 録画時間表示
- [ ] 一時停止/再開

### 8.3 Post-Recording
- [ ] 録画完了後のプロジェクト追加
- [ ] WebM → トラックへ追加

---

## Phase 9: Export

### 9.1 FFmpeg Integration
- [ ] `lib/ffmpeg/index.ts` - FFmpeg初期化
- [ ] 進捗コールバック
- [ ] フォント読み込み

### 9.2 Timeline Builder
- [ ] `lib/export/timeline-builder.ts` - セグメント構築
- [ ] ギャップ処理
- [ ] オーバーレイ適用

### 9.3 Export UI
- [ ] `ExportDialog` - エクスポートダイアログ
- [ ] 解像度選択
- [ ] 進捗表示
- [ ] ダウンロード

---

## Phase 10: Project Management

### 10.1 Project List
- [ ] `ProjectList` - プロジェクト一覧画面
- [ ] プロジェクト作成
- [ ] プロジェクト削除
- [ ] プロジェクト選択

### 10.2 Project Persistence
- [ ] 自動保存
- [ ] 編集データの永続化
- [ ] プロジェクト切り替え

---

## Phase 11: UI Polish

### 11.1 Layout
- [ ] `Header` - ヘッダー（プロジェクト名、操作ボタン）
- [ ] `Sidebar` - サイドバー（アセット、ツール）
- [ ] レスポンシブ対応

### 11.2 Interaction
- [ ] キーボードショートカット
  - Space: 再生/一時停止
  - Delete: 選択クリップ削除
  - S: 分割
  - Arrow Keys: フレーム移動 / トラック間移動
- [ ] Undo/Redo (将来的)

### 11.3 Accessibility
- [ ] フォーカス管理
- [ ] ARIA ラベル

---

## Dependency Graph

```
Phase 1 (Setup)
    ↓
Phase 2 (Data Layer)
    ↓
Phase 3 (Timeline) ←→ Phase 5 (Preview)
    ↓
Phase 4 (DnD)
    ↓
Phase 6 (Overlay)
    ↓
Phase 7 (Import) ←→ Phase 8 (Recording)
    ↓
Phase 9 (Export)
    ↓
Phase 10 (Project)
    ↓
Phase 11 (Polish)
```

---

## Notes

- 各Phaseはさらに細かいタスクに分割可能
- Phase 3-5 は並行開発可能
- Phase 6 は Phase 5 に依存
- Storybook でコンポーネント単位で開発・テスト
