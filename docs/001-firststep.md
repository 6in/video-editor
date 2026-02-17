# Movie Editor - プロジェクト概要

## 1. システム概要

ブラウザベースの動画編集アプリケーション。
**Vite + TypeScript + Vanilla JS** で構築され、**FFmpeg.wasm** でメディア処理、**OPFS** でファイル管理を行う。

### 技術スタック
- Build Tool: Vite
- Language: TypeScript
- Styling: Tailwind CSS
- Media Engine: FFmpeg.wasm (v0.12)
- Storage: OPFS (Origin Private File System)
- Icons: Lucide

## 2. 主な機能

### 2.1 メディア管理
- ビデオ/オーディオファイルのインポート
- OPFSへのファイル保存
- サムネイル生成

### 2.2 タイムライン操作
- **トラック**: ビデオ/オーディオ/オーバーレイ
- **クリップ**: 配置、選択、移動、トリミング、分割、削除
- **スナップ**: クリップ端・プレイヘッドへの吸着

### 2.3 オーバーレイ
- テキスト、矢印、矩形
- キャンバス上での直接操作

### 2.4 エクスポート
- FFmpeg.wasmでMP4出力

## 3. 現在の課題

- **Drag & Drop**: Vanilla JS実装が不安定（フリッカー、選択解除）
- **キーボード操作**: トラック間移動で競合状態
- **State/UI同期**: 手動イベントリスナーでメンテナンス困難

## 4. 実装計画

### 目標
React.js + Zustandで新規UIを実装し、パフォーマンス・安定性・保守性の高い動画編集アプリを構築する。

### 状態管理
- **Zustand** を採用
- 既存の `TimelineState` は参考にするが、新規にZustandストアを構築

### 移行方針
- **既存コードは再利用しない** - 参考として活用
- **新規プロジェクトとして実装** - 既存ソースとは別に新UIを構築

### テスト方針
- AIがチェックリストを作成
- ユーザーが手動でテスト実施（当面）

### 使用ライブラリ
- React (UI)
- dnd-kit (Drag & Drop)
- lucide-react (Icons)
- Tailwind CSS (Styling)

### 実装フェーズ

| Phase | 内容 |
|-------|------|
| 1 | Setup - React + Zustand環境構築 |
| 2 | Timeline - タイムライン コンポーネント実装 |
| 3 | DnD - dnd-kitでドラッグ&ドロップ実装 |
| 4 | Preview - プレビュー・オーバーレイ実装 |
| 5 | Polish - 全体調整・最適化 |

### コンポーネント構成
```
App
├── ProjectList
└── Editor
    ├── Header
    ├── MainArea
    │   ├── Sidebar (Media Library)
    │   ├── PreviewArea
    │   │   ├── VideoPlayer
    │   │   └── OverlayCanvas
    │   └── PropertiesPanel
    └── TimelineArea
        ├── TimeRuler
        ├── TrackList
        │   ├── TrackHeader
        │   └── TrackLane
        │       └── Clip
        └── Playhead
```

## 5. 次のステップ

### 即時アクション
1. プロジェクト初期化 (React + Vite + TypeScript)
2. Zustand, dnd-kit, Tailwind CSS インストール
3. 基本コンポーネント構成作成

### 実装後バックログ
- キーボード操作の検証
- オーバーレイ互換性改善
- 高度編集機能（リンク選択、リップル削除）

## 6. 参考資料

- `example/MovieEditor/docs/current_system_spec.md` - 現システム詳細仕様
- `example/MovieEditor/docs/react_migration_plan.md` - React移行設計
- `example/MovieEditor/docs/TASK.md` - タスク進捗
- `example/MovieEditor/docs/TODO.md` - 移行チェックリスト
