# fix: audio export noise（Mac + Vivaldi）修正プラン

作成日: 2026-02-24  
作業ブランチ: `fix/audio-export-noise`

## 背景
- 現象: 音声トラックが存在するにもかかわらず、MP4書き出し後に音声がノイズ化する。
- 対象環境: macOS / Vivaldi。
- 補足: 録画入力は「ブラウザ音声キャプチャAPI由来の1トラック」が前提。

## 今回の修正方針
1. **本命対策（書き出し側）**
   - FFmpegの音声エンコード条件を明示固定し、ブラウザ由来入力の揺れを吸収する。
   - 追加: `-b:a 192k -ar 48000 -ac 2`
2. **補助対策（録画側）**
   - 画面音声 + マイク音声の複数入力時に、録画前に単一トラックへミックスする処理を追加。
   - ただし今回ユーザー前提が「常に1トラック」のため、運用上は不要な可能性あり（後述）。
3. **管理上の差分**
   - `.serena/` を `.gitignore` に追加（ローカル補助ファイル除外）。

## 変更ファイル一覧
- `packages/app/src/lib/export/index.ts`
- `packages/app/src/lib/recorder/index.ts`
- `.gitignore`

## git diff 出力（現時点）

```diff
diff --git a/.gitignore b/.gitignore
index 9e2fe0c..5917c51 100644
--- a/.gitignore
+++ b/.gitignore
@@ -44,4 +44,6 @@ public/fonts/*.otf
 public/fonts/*.ttf
 
 .playwright-mcp/
-work/
\ No newline at end of file
+work/
+
+.serena/
\ No newline at end of file
diff --git a/packages/app/src/lib/export/index.ts b/packages/app/src/lib/export/index.ts
index 5d583df..7b289ad 100644
--- a/packages/app/src/lib/export/index.ts
+++ b/packages/app/src/lib/export/index.ts
@@ -92,6 +92,9 @@ export async function exportVideo(
       '-c:v', 'libx264',
       '-preset', 'ultrafast',
       '-c:a', 'aac',
+      '-b:a', '192k',
+      '-ar', '48000',
+      '-ac', '2',
       '-y',
       'output.mp4',
     ])
diff --git a/packages/app/src/lib/recorder/index.ts b/packages/app/src/lib/recorder/index.ts
index c3c6c3f..846c402 100644
--- a/packages/app/src/lib/recorder/index.ts
+++ b/packages/app/src/lib/recorder/index.ts
@@ -25,6 +25,8 @@ export class Recorder {
   private pausedTime: number = 0
   private stream: MediaStream | null = null
   private audioStream: MediaStream | null = null
+  private mixedAudioContext: AudioContext | null = null
+  private mixedDestination: MediaStreamAudioDestinationNode | null = null
   private timeInterval: number | null = null
   private options: RecorderOptions
 
@@ -81,7 +83,12 @@ export class Recorder {
         this.stop()
       }
 
-      const tracks = [...this.stream.getTracks()]
+      const videoTracks = this.stream.getVideoTracks()
+      const audioTracks: MediaStreamTrack[] = []
+      const displayAudioTracks = this.stream.getAudioTracks()
+      if (displayAudioTracks.length > 0) {
+        audioTracks.push(...displayAudioTracks)
+      }
 
       if (deviceId !== null) {
         try {
@@ -89,13 +96,25 @@ export class Recorder {
             audio: deviceId ? { deviceId: { exact: deviceId } } : true,
             video: false,
           })
-          tracks.push(...this.audioStream.getTracks())
+          const micTracks = this.audioStream.getAudioTracks()
+          if (micTracks.length > 0) {
+            audioTracks.push(...micTracks)
+          }
         } catch {
           // Mic access denied, continue without audio
         }
       }
 
-      const combinedStream = new MediaStream(tracks)
+      const combinedStream = new MediaStream(videoTracks)
+
+      if (audioTracks.length === 1) {
+        combinedStream.addTrack(audioTracks[0])
+      } else if (audioTracks.length > 1) {
+        const mixedTrack = this.mixAudioTracks(audioTracks)
+        if (mixedTrack) {
+          combinedStream.addTrack(mixedTrack)
+        }
+      }
 
       const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
         ? 'video/webm;codecs=vp9'
@@ -212,10 +231,45 @@ export class Recorder {
       this.audioStream.getTracks().forEach(track => track.stop())
       this.audioStream = null
     }
+
+    if (this.mixedDestination) {
+      this.mixedDestination.stream.getTracks().forEach(track => track.stop())
+      this.mixedDestination = null
+    }
+
+    if (this.mixedAudioContext) {
+      this.mixedAudioContext.close().catch(() => {})
+      this.mixedAudioContext = null
+    }
     
     this.mediaRecorder = null
     this.chunks = []
   }
+
+  private mixAudioTracks(audioTracks: MediaStreamTrack[]): MediaStreamTrack | null {
+    try {
+      const audioContext = new AudioContext({ sampleRate: 48000 })
+      const destination = audioContext.createMediaStreamDestination()
+
+      for (const track of audioTracks) {
+        const sourceStream = new MediaStream([track])
+        const source = audioContext.createMediaStreamSource(sourceStream)
+        source.connect(destination)
+      }
+
+      const mixedTrack = destination.stream.getAudioTracks()[0] || null
+      if (!mixedTrack) {
+        audioContext.close().catch(() => {})
+        return null
+      }
+
+      this.mixedAudioContext = audioContext
+      this.mixedDestination = destination
+      return mixedTrack
+    } catch {
+      return audioTracks[0] ?? null
+    }
+  }
 }
 
 export function formatRecordTime(seconds: number): string {
```

## 適用/整理の推奨（Push可能になったら）

### A. 最小適用（1トラック前提を厳守）
- 残す: `packages/app/src/lib/export/index.ts` のみ。
- 戻す: `packages/app/src/lib/recorder/index.ts`（ミックス処理）を差し戻し。
- `.gitignore` はチーム運用ルールに合わせて採否判断。

### B. 互換性重視（将来の複数音源も想定）
- 3ファイルすべて維持。
- マイク併用時やデバイス差異に対してより堅牢。

## 手元確認チェックリスト
- 新規録画（1トラック）を作成し、MP4出力の音声にノイズがないこと。
- 可能なら別デバイスでも同条件で再確認。
- 型エラー確認: `packages/app/src/lib/export/index.ts` / `packages/app/src/lib/recorder/index.ts` は変更時点でエラーなし。

## 備考
- ネットワーク制約でPushできないため、本ドキュメントはローカルでの修正記録・引き継ぎ用途。
- Push可能になったタイミングで、A/Bどちらの方針で確定するかを最終決定してください。
