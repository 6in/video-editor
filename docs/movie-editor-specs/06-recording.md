# 6. 画面録画

画面共有APIを利用した画面録画機能。録画データはWebMフォーマットでOPFSに保存される。

## 6.1 録画フロー

```
1. プロジェクト作成
   └─ プロジェクト一覧 → 「新規プロジェクト」

2. 録画設定モーダル
   ├─ マイクデバイス選択（ドロップダウン）
   └─ 「録画開始」ボタン

3. 画面共有ダイアログ（ブラウザネイティブ）
   ├─ 画面/ウィンドウ/タブを選択
   └─ システム音声の共有許可

4. 録画中
   ├─ ヘッダーに録画時間タイマー表示
   ├─ プレビュー領域にライブストリーム表示
   └─ 「録画停止」ボタン

5. 録画完了
   ├─ WebM Blobを生成
   ├─ VideoManagerに読み込み
   ├─ タイムラインに自動配置（Video + Audioクリップ）
   └─ OPFSに保存
```

## 6.2 Recorderクラス

画面録画のコアロジックを管理するクラス。

### 状態遷移

```
idle ──[start()]──→ recording ──[pause()]──→ paused
                       ↑                        │
                       └────────[resume()]───────┘
                       │
                   [stop()]
                       ↓
                     idle（RecordingResult返却）
```

### 型定義

```typescript
type RecorderState = 'idle' | 'recording' | 'paused'

interface AudioDevice {
  deviceId: string
  label: string
}

interface RecorderOptions {
  audioDeviceId?: string
  onStateChange?: (state: RecorderState) => void
  onTimeUpdate?: (time: number) => void
  onError?: (error: Error) => void
}

interface RecordingResult {
  blob: Blob       // WebMフォーマットの録画データ
  duration: number  // 秒単位の録画時間
}
```

### メソッド

| メソッド | 説明 |
|---------|------|
| `Recorder.getAudioDevices()` | 利用可能なマイクデバイス一覧を取得（`enumerateDevices`） |
| `Recorder.requestMicPermission()` | マイクの使用許可をリクエスト |
| `start(audioDeviceId?)` | 画面共有＋録画開始 |
| `pause()` | 一時停止 |
| `resume()` | 再開 |
| `stop()` | 停止してRecordingResultを返却 |
| `cancel()` | 録画を破棄して停止 |
| `getStream()` | 現在のMediaStreamを取得（プレビュー用） |

**ソース**: `packages/app/src/lib/recorder/index.ts`

## 6.3 ストリーム構成

録画には最大3種類のトラックを組み合わせる。

```
┌─────────────────────────────────────────┐
│            getDisplayMedia()             │
│  ┌────────────┐  ┌────────────────────┐ │
│  │ Video Track │  │ Audio Track (任意) │ │
│  │ (画面映像)  │  │ (システム音声)     │ │
│  └────────────┘  └────────────────────┘ │
└─────────────────────────────────────────┘
                    ＋
┌─────────────────────────────────────────┐
│             getUserMedia()              │
│  ┌────────────────────┐                 │
│  │ Audio Track (任意)  │                │
│  │ (マイク音声)        │                │
│  └────────────────────┘                 │
└─────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────┐
│         Combined MediaStream            │
│  Video + SystemAudio + MicAudio         │
└─────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────┐
│            MediaRecorder                │
│  MIME: video/webm;codecs=vp9            │
│  データ収集: 1秒間隔                     │
└─────────────────────────────────────────┘
```

### getDisplayMedia設定

```typescript
navigator.mediaDevices.getDisplayMedia({
  video: { displaySurface: 'monitor' },
  audio: true,   // システム音声を含む
})
```

### getUserMedia設定（マイク）

```typescript
navigator.mediaDevices.getUserMedia({
  audio: deviceId ? { deviceId: { exact: deviceId } } : true,
  video: false,
})
```

- マイクは任意（`audioDeviceId === null` で省略）
- マイクアクセス拒否時はシステム音声のみで続行

### MediaRecorder設定

| 設定 | 値 |
|------|-----|
| MIME Type | `video/webm;codecs=vp9`（非対応時は `video/webm`） |
| データ収集間隔 | 1000ms |
| 時間更新間隔 | 100ms（`onTimeUpdate`コールバック） |

## 6.4 録画完了後の処理

### VideoManagerへの登録

```typescript
const id = `project-${currentProject.id}-recording`
await videoManager.loadVideo(id, result.blob)
// → Blob URL作成 → <video>要素生成 → canplay待機
```

### タイムラインへの自動配置

録画完了時、以下のクリップが自動生成される:

1. **Videoトラック**にVideoクリップ
   - `startTime: 0`, `duration: recording.duration`
   - `sourceFileId`: VideoManager上のID

2. **Audioトラック**にAudioクリップ
   - `startTime: 0`, `duration: recording.duration`
   - `properties.waveformPeaks`: 録画Blobから抽出した波形データ

### OPFSへの保存

```
projects/{projectId}/
├── recording.webm      ← 録画Blob
└── edit-data.json      ← タイムライン状態（自動保存で更新）
```

**ソース**: `packages/app/src/App.tsx`（録画ハンドラ部分）

## 6.5 波形データの抽出

AudioトラックのクリップにはWaveform（波形）データが付与される。

### 処理フロー

```
WebM Blob
  ↓ AudioContext.decodeAudioData()
Float32Array (PCMデータ)
  ↓ ピーク値の抽出（サンプリング）
number[] (waveformPeaks)
  ↓ クリップのpropertiesに保存
タイムラインで波形表示
```

## 6.6 UI状態管理

### 状態変数

| 変数 | 型 | 説明 |
|------|-----|------|
| `recording` | `RecordingResult \| null` | 録画結果 |
| `videoId` | `string \| null` | VideoManager上のID |
| `isRecording` | `boolean` | 録画中フラグ |
| `isRecordingPreparing` | `boolean` | 準備中フラグ |
| `recordingStream` | `MediaStream \| null` | ライブプレビュー用ストリーム |
| `recordingTime` | `number` | 録画経過時間（秒） |
| `audioDevices` | `AudioDevice[]` | マイクデバイス一覧 |
| `selectedAudioDeviceId` | `string` | 選択中のマイクID |

### 表示条件

| 状態 | UI表示 |
|------|--------|
| `!videoId && !isRecording` | 録画設定モーダル |
| `isRecordingPreparing` | スピナー |
| `isRecording` | ヘッダーに録画タイマー＋停止ボタン、プレビューにライブストリーム |
| `videoId` あり | 通常のエディタ画面 |

## 6.7 エラーハンドリング

| エラー | 原因 | 対応 |
|--------|------|------|
| `NotAllowedError` | 画面共有が拒否された | アラート表示「画面共有が許可されていません」 |
| マイクアクセス拒否 | ユーザーが拒否 | マイクなしで続行（サイレントフォールバック） |
| ストリーム終了 | ユーザーが共有を停止 | `stop()` を自動呼出し |
