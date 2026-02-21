# 2. データモデル

動画エディタのデータ構造を定義する。すべてのデータはプロジェクト単位で管理される。

## 2.1 プロジェクト

プロジェクトは編集作業の最上位単位。

```typescript
Project {
  id: string              // UUID
  name: string            // プロジェクト名
  createdAt: number       // 作成日時 (Unix timestamp ms)
  updatedAt: number       // 更新日時
  mediaFiles: MediaFileInfo[]  // 関連メディアファイル
}
```

```typescript
MediaFileInfo {
  id: string
  name: string
  type: 'video' | 'audio'
  durationSec: number
  width?: number          // 映像の場合のみ
  height?: number
  sizeBytes: number
}
```

**ソース**: `packages/app/src/types/index.ts`

## 2.2 編集データ (EditData)

プロジェクトの編集状態を表す永続化対象データ。

```typescript
EditData {
  projectId: string
  timeline: Timeline
  overlays: OverlayData[]
  videoFileName?: string
  videoDuration?: number
  overlayCoordSpace?: 'ratio'  // 座標系識別子
}
```

**ソース**: `packages/app/src/types/index.ts`, `packages/app/src/lib/storage/project-store.ts`

## 2.3 タイムライン

タイムラインは複数のトラックを持ち、各トラックは複数のクリップを持つ。

### タイムライン構造

```typescript
Timeline {
  totalDuration: number   // 全体の長さ (秒)
  tracks: Track[]         // トラック一覧
  fps: number             // フレームレート (デフォルト 30)
}
```

### トラック

```typescript
Track {
  id: string
  type: TrackType         // 'video' | 'audio' | 'overlay' | 'cut'
  name: string            // 表示名
  clips: Clip[]
  muted: boolean
  visible: boolean
}
```

**トラックの種類と役割**:

| トラック種別 | 用途 | クリップの移動 | クリップのトリム |
|------------|------|---------------|----------------|
| `video` | メイン映像 | 不可（ロック） | 不可（ロック） |
| `audio` | 音声波形 | 不可（ロック） | 不可（ロック） |
| `overlay` | テキスト/矢印/矩形 | 可能 | 可能 |
| `cut` | カット領域 | 可能 | 可能 |

### クリップ

クリップはトラック上の1つの要素。開始時刻と長さで時間軸上の位置を定義する。

```typescript
Clip {
  id: string
  trackId: string         // 所属トラックID
  type: ClipType          // 'video' | 'audio' | 'text' | 'arrow' | 'rect' | 'cut'
  startTime: number       // 開始時刻 (秒)
  duration: number        // 長さ (秒)
  sourceOffset: number    // ソース内のオフセット
  sourceFileId: string    // 関連ファイルID（オーバーレイの場合はoverlay.id）
  cutRegions: CutRegion[] // カット領域
  properties?: ClipProperties
}
```

### クリップのプロパティ

クリップの種類によって異なるプロパティを持つ。

```typescript
ClipProperties {
  // テキスト
  text?: string
  fontSize?: number        // 映像幅に対する比率 (例: 0.04)
  fontColor?: string       // CSS色形式
  fontFamily?: string
  textStrokeColor?: string
  textStrokeWidth?: number

  // 矢印
  x1?: number; y1?: number  // 始点 (比率座標)
  x2?: number; y2?: number  // 終点 (比率座標)
  arrowColor?: string
  arrowWidth?: number
  arrowStrokeColor?: string
  arrowStrokeWidth?: number

  // 矩形
  strokeColor?: string
  strokeWidth?: number
  fillColor?: string
  borderRadius?: number

  // 音声
  waveformPeaks?: number[] // 波形データ

  // 位置 (エクスポート用)
  posX?: number
  posY?: number
}
```

**ソース**: `packages/app/src/types/index.ts`, `packages/components/src/timeline/types.ts`

## 2.4 オーバーレイ

オーバーレイは映像上に重ねて表示する要素。座標はすべて映像サイズに対する比率（0〜1）で管理する。

```typescript
Overlay {
  id: string
  type: 'text' | 'arrow' | 'rect'
  x: number               // 左上X (映像幅に対する比率 0-1)
  y: number               // 左上Y (映像高さに対する比率 0-1)
  width: number            // 幅 (比率)
  height: number           // 高さ (比率)
  properties: Record<string, any>
}
```

**オーバーレイとクリップの関係**:
- 各オーバーレイは対応するクリップを持つ（`sourceFileId === overlay.id`）
- クリップの `startTime` と `duration` がオーバーレイの表示期間を決定
- オーバーレイの位置・見た目は `Overlay` オブジェクトに、時間情報は `Clip` に格納

```
Overlay (空間情報)          Clip (時間情報)
├── id ←─────────────────── sourceFileId
├── type                    ├── startTime
├── x, y, width, height    ├── duration
└── properties              └── trackId
```

**ソース**: `packages/app/src/components/OverlayEditor/types.ts`

## 2.5 カット領域

映像から除外する時間範囲。

```typescript
CutRegion {
  start: number   // 開始時刻 (秒)
  end: number     // 終了時刻 (秒)
}
```

**キープセグメント（カットの補集合）**:

```typescript
KeepSegment {
  start: number
  end: number
}
```

例: 10秒の動画で 3-5秒をカットした場合:
- CutRegion: `[{start: 3, end: 5}]`
- KeepSegments: `[{start: 0, end: 3}, {start: 5, end: 10}]`
- 出力動画: 8秒（0-3秒 + 5-10秒を結合）

**ソース**: `packages/app/src/lib/cut-regions.ts`

## 2.6 座標系

オーバーレイの位置は**ビデオ座標空間**（比率 0-1）で管理し、表示時にディスプレイ座標に変換する。

```
ビデオ座標空間 (0-1 ratio)
┌──────────────────┐
│ (0,0)      (1,0) │
│                  │
│    overlay       │  ← x: 0.2, y: 0.3, w: 0.3, h: 0.1
│    [text]        │
│                  │
│ (0,1)      (1,1) │
└──────────────────┘
         │
         ▼ getDisplayArea() + ratioToDisplay()
ディスプレイ座標空間 (ピクセル)
┌──────────────────────────┐
│  ┌──────────────────┐    │  ← レターボックス/ピラーボックス対応
│  │   overlay         │    │
│  │   [text]          │    │
│  └──────────────────┘    │
└──────────────────────────┘
```

**変換ユーティリティ**:
- `getDisplayArea(canvasW, canvasH, videoW, videoH)` → 映像の表示領域を算出
- `ratioToDisplay(rx, ry, area)` → 比率座標 → ディスプレイピクセル
- `displayToRatio(dx, dy, area)` → ディスプレイピクセル → 比率座標

**ソース**: `packages/app/src/lib/coordinates.ts`

## 2.7 エンティティ関連図

```
Project (1)
├── EditData (1)
│   ├── Timeline (1)
│   │   └── Track (N)
│   │       └── Clip (N)
│   │           ├── type: video/audio  → ロック（移動/トリム不可）
│   │           ├── type: text/arrow/rect → Overlay と 1:1 対応
│   │           └── type: cut → カット領域を表現
│   └── Overlay (N)
│       └── Clip に sourceFileId で紐づく
├── recording.webm (1)  → 録画データ
└── media-{id}.{ext} (N) → インポートメディア
```
