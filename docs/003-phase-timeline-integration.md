# Phase 3: Timeline Integration

## 作業内容

### 3.1 Timeline コンポーネント統合
- [ ] `Timeline` - メインタイムラインコンポーネント
- [ ] `TrackList` - トラックリスト（TrackHeader + TrackLane）
- [ ] ズーム・スクロール機能
- [ ] クリップ選択・移動（ドラッグなし）

### 3.2 基本操作
- [ ] 再生/一時停止
- [ ] プレイヘッド操作（ドラッグでシーク）
- [ ] キーボード操作（Space: 再生/一時停止）

### 3.3 データ連携
- [ ] Zustand Store との連携
- [ ] クリップ選択状態の同期
- [ ] 現在時間の更新

## 次のフェーズ（案）

### Phase 4: Project Management
- プロジェクト一覧
- プロジェクト作成
- プロジェクト選択

### Phase 5: Screen Recording
- 画面キャプチャ
- OPFSへの保存
- 録画完了後のプロジェクト追加

### Phase 6: Video Playback
- 動画再生
- ステップ再生
- フレーム移動（前後）
- 先頭/末尾移動

### Phase 7: Drag & Drop
- dnd-kit実装
- クリップ移動
- トラック間移動
- スナップ機能

### Phase 8: Overlay Editing
- Canvas上のオーバーレイ操作
- テキスト・矢印・矩形追加
- プロパティ編集

### Phase 9: Export
- FFmpeg.wasm統合
- 動画書き出し