# 8. 状態管理と永続化

Zustandによるリアクティブな状態管理、Commandパターンによるundo/redo、OPFSによるブラウザ内永続化。

## 8.1 ストアの全体像

```
┌──────────────────────────────────────────────────┐
│                   UI (React)                      │
│                                                   │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────┐ │
│  │ projectStore │  │timelineStore │  │commandStore│ │
│  │             │  │              │  │           │ │
│  │ - projects  │  │ - timeline   │  │ - history │ │
│  │ - current   │  │ - tracks     │  │ - canUndo │ │
│  │ - screen    │  │ - clips      │  │ - canRedo │ │
│  └──────┬──────┘  └──────┬───────┘  └─────┬─────┘ │
│         │                │                 │       │
└─────────┼────────────────┼─────────────────┼───────┘
          │                │                 │
          ▼                ▼                 ▼
┌─────────────────────────────────────────────────┐
│                 OPFS (永続化層)                   │
│  projects/{id}/edit-data.json                    │
│  projects/{id}/recording.webm                    │
└─────────────────────────────────────────────────┘
```

## 8.2 useProjectStore

プロジェクトの一覧管理、作成、選択、削除を担当。

### 状態

```typescript
interface ProjectState {
  projects: Project[]
  currentProject: Project | null
  screen: 'project-list' | 'editor'
  isLoading: boolean
}
```

### アクション

| アクション | 説明 |
|-----------|------|
| `loadProjects()` | localStorageからプロジェクト一覧を読み込み |
| `createProject(name)` | 新規プロジェクトを作成（UUID生成） |
| `selectProject(id)` | プロジェクトを選択し、screen を 'editor' に遷移 |
| `deleteProject(id)` | プロジェクト削除（localStorage + OPFSのファイル） |
| `updateProject(id, updates)` | メタデータ更新 |
| `closeProject()` | エディタを閉じて 'project-list' に戻る |

### 永続化

- **保存先**: localStorage（キー `'movie-editor-projects'`）
- **保存タイミング**: プロジェクトの作成・更新・削除時に即座に保存
- **保存内容**: プロジェクトのメタデータ（ID, 名前, 日時, メディアファイル情報）

**ソース**: `packages/app/src/stores/projectStore.ts`

## 8.3 useTimelineStore

タイムラインの状態（トラック、クリップ、再生位置、ズーム）を管理。

### 状態

```typescript
interface TimelineState {
  timeline: Timeline
  currentTime: number
  selectedClipId: string | null
  isPlaying: boolean
  zoom: number              // 10-200
}

interface Timeline {
  totalDuration: number
  tracks: Track[]
  fps: number
}
```

### アクション

| カテゴリ | アクション | 説明 |
|---------|-----------|------|
| 再生制御 | `setCurrentTime(time)` | プレイヘッド位置を更新 |
| | `setIsPlaying(playing)` | 再生/停止の切り替え |
| 表示 | `setZoom(zoom)` | ズームレベル設定（10-200にクランプ） |
| 選択 | `selectClip(clipId)` | クリップを選択/選択解除 |
| トラック | `addTrack(track)` | トラック追加（UUID自動生成） |
| | `removeTrack(trackId)` | トラック削除 |
| クリップ | `addClip(trackId, clip)` | クリップ追加（UUID自動生成） |
| | `updateClip(clipId, updates)` | クリップのプロパティ更新 |
| | `moveClip(clipId, trackId, startTime)` | クリップの移動 |
| | `removeClip(clipId)` | クリップ削除 |
| クエリ | `getClip(clipId)` | クリップ取得 |
| | `getTrack(trackId)` | トラック取得 |
| | `getTracks()` | 全トラック取得 |
| リセット | `resetTimeline()` | タイムライン状態を初期化 |

### 永続化

- timelineStore自体は永続化を行わない
- App.tsxの自動保存機能を通じてOPFSに保存される

**ソース**: `packages/app/src/stores/timelineStore.ts`

## 8.4 useCommandStore（Undo/Redo）

Commandパターンによる操作履歴の管理。

### 状態

```typescript
interface CommandStore {
  canUndo: boolean
  canRedo: boolean
  historyLength: number
  currentIndex: number
}
```

### アクション

| アクション | 説明 |
|-----------|------|
| `execute(command)` | コマンドを実行して履歴に追加 |
| `record(command)` | 実行済みコマンドを履歴に記録（状態は適用済み） |
| `undo()` | 直前のコマンドを取り消し |
| `redo()` | 取り消したコマンドをやり直し |
| `clear()` | 履歴をすべてクリア |

**ソース**: `packages/app/src/stores/commandStore.ts`

## 8.5 Commandパターン

### インターフェース

```typescript
interface Command {
  execute(): void    // コマンドの実行
  undo(): void       // 取り消し
  redo(): void       // やり直し
  readonly description: string
}
```

### CommandHistoryクラス

```
履歴配列:  [Cmd1] [Cmd2] [Cmd3] [Cmd4]
                              ↑
                         currentIndex
```

- 最大履歴数: **50**
- `execute()` / `record()` → 配列に追加、currentIndex後の履歴は破棄
- `undo()` → `commands[currentIndex].undo()` 呼出し、currentIndex--
- `redo()` → currentIndex++、`commands[currentIndex].redo()` 呼出し

**ソース**: `packages/app/src/lib/commands/CommandHistory.ts`

### コマンド一覧

#### クリップ操作コマンド

| コマンド | 説明 | 記録内容 |
|---------|------|---------|
| `MoveClipCommand` | クリップの移動 | clipId, 旧startTime, 新startTime |
| `TrimClipCommand` | クリップのトリム | clipId, 旧/新startTime, 旧/新duration |
| `AddClipCommand` | クリップの追加 | trackId, クリップデータ |
| `RemoveClipCommand` | クリップの削除 | クリップの完全なスナップショット |
| `MoveClipToTrackCommand` | トラック間移動 | クリップ, 新trackId, 新startTime |

**ソース**: `packages/app/src/lib/commands/clipCommands.ts`

#### オーバーレイ操作コマンド

| コマンド | 説明 | 記録内容 |
|---------|------|---------|
| `AddOverlayCommand` | オーバーレイ追加 | overlay, clipData, clipTrackId |
| `RemoveOverlayCommand` | オーバーレイ削除 | overlay, 対応クリップのスナップショット |
| `UpdateOverlayCommand` | プロパティ変更 | overlayId, 旧状態, 新状態 |

**ソース**: `packages/app/src/lib/commands/overlayCommands.ts`

### execute vs record

| メソッド | 使い分け |
|---------|---------|
| `execute(cmd)` | UIアクションでコマンドを実行する場合（execute→状態変更→履歴追加） |
| `record(cmd)` | ドラッグ操作など、状態変更が先に行われた場合（状態変更済み→履歴追加のみ） |

## 8.6 OPFS永続化

### ディレクトリ構造

```
OPFS Root
└── projects/
    └── {projectId}/
        ├── edit-data.json      # タイムライン + オーバーレイ状態
        └── recording.webm      # 録画データ（Blob）
```

### OPFSモジュール

| 関数 | 説明 |
|------|------|
| `initStorage()` | OPFSルートの初期化 |
| `saveFile(projectId, fileName, blob)` | ファイル書き込み |
| `readFile(projectId, fileName)` | ファイル読み取り |
| `deleteFile(projectId, fileName)` | ファイル削除 |
| `fileExists(projectId, fileName)` | 存在チェック |
| `deleteProject(projectId)` | プロジェクトディレクトリごと削除 |
| `getStorageEstimate()` | ストレージ使用量の取得 |

**ソース**: `packages/app/src/lib/opfs/index.ts`

### 高レベルストレージAPI

| 関数 | 説明 |
|------|------|
| `saveEditData(projectId, editData)` | タイムライン状態をJSONで保存 |
| `loadEditData(projectId)` | タイムライン状態を読み込み |
| `saveRecordingBlob(projectId, blob)` | 録画Blobを保存 |
| `loadRecordingBlob(projectId)` | 録画Blobを読み込み |

**ソース**: `packages/app/src/lib/storage/project-store.ts`

### EditDataフォーマット

```typescript
interface EditData {
  projectId: string
  timeline: Timeline           // トラック・クリップの完全な状態
  overlays: OverlayData[]      // オーバーレイの状態
  videoDuration?: number       // 映像の長さ
  overlayCoordSpace?: 'ratio'  // 座標系の種別（マイグレーション用）
}
```

## 8.7 自動保存

### トリガー

Command履歴の変更を監視して自動保存を実行する。

```typescript
// 監視対象
[historyLength, currentIndex, currentProject, videoId]
```

### デバウンス

- **遅延**: 2000ms（2秒）
- 新しい変更があれば既存のタイマーをクリアして再設定

### 保存タイミングの制御

| 条件 | 自動保存 |
|------|---------|
| 初回ロード中 (`isLoading`) | 無効 |
| 映像未読込 (`!videoId`) | 無効 |
| ロード完了後500ms以内 | 無効 |
| 上記以外 | 有効 |

### フロー

```
ユーザー操作
  ↓
Command実行（execute/record/undo/redo）
  ↓
useCommandStore更新（historyLength/currentIndex変化）
  ↓
useEffect検知 → デバウンスタイマー起動（2秒）
  ↓
saveEditData() → OPFS書き込み
  ↓
💾 Auto-saved
```

## 8.8 ストア間の連携

### データフロー

```
                  ┌─────────────────┐
                  │  projectStore   │
                  │  (プロジェクト)   │
                  └────────┬────────┘
                           │ selectProject()
                           ▼
              ┌────────────────────────┐
              │   OPFS → loadEditData  │
              └────────────┬───────────┘
                           │ タイムライン復元
                           ▼
                  ┌─────────────────┐
                  │ timelineStore   │◄──── commandStore
                  │ (タイムライン)    │      (undo/redo)
                  └────────┬────────┘
                           │ 状態変更
                           ▼
              ┌────────────────────────┐
              │  auto-save → OPFS     │
              └────────────────────────┘
```

### プロジェクト読み込みフロー

```
1. selectProject(id) → screen = 'editor'
2. loadEditData(id) → EditData取得
3. loadRecordingBlob(id) → WebM Blob取得
4. videoManager.loadVideo(id, blob) → <video>要素生成
5. timelineStore: トラック・クリップ状態を復元
6. overlays: オーバーレイ状態を復元
7. commandStore.clear() → 履歴をリセット
8. autoSaveReady = true（500ms後）
```

### プロジェクト終了フロー

```
1. closeProject()
2. timelineStore.resetTimeline()
3. commandStore.clear()
4. screen = 'project-list'
```

**ソース**: `packages/app/src/App.tsx`
