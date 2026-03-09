# オーディオストリームなし動画のエクスポートエラー修正

## 問題の概要

Windows環境で録画した動画ファイルをエクスポート（MP4/GIF）しようとすると、以下のエラーが発生していました：

```
Stream specifier ':a' in filtergraph description ... matches no streams.
Aborted()
Export failed: ErrnoError: FS error
```

### 原因

入力動画ファイルに**オーディオストリームが存在しない**にも関わらず、FFmpegのフィルターグラフでオーディオストリーム（`:a`）を処理しようとしていたため、FFmpegがエラーを返していました。

Windows環境や、マイク録音をオフにした状態で録画すると、ビデオストリームのみの動画が生成されるケースがあります。

## 修正内容

### 1. オーディオストリーム自動検出機能の実装

入力動画のオーディオストリームの有無を自動的に検出する機能を追加しました。

#### packages/app版の修正

**ファイル**: `packages/app/src/lib/export/index.ts`

```typescript
/**
 * Detect if input video has an audio stream by parsing FFmpeg logs
 */
async function detectAudioStream(ffmpeg: FFmpeg, inputFileName: string): Promise<boolean> {
  const logMessages: string[] = []
  const logHandler = ({ message }: { message: string }) => {
    logMessages.push(message)
  }

  ffmpeg.on('log', logHandler)

  try {
    // Run ffmpeg to probe input (will "fail" but output stream info)
    await ffmpeg.exec(['-i', inputFileName, '-f', 'null', '-'])
  } catch (error) {
    // Expected to fail, we just want the log output
  }

  ffmpeg.off('log', logHandler)

  // Parse log messages to detect audio stream
  // Look for patterns like "Stream #0:1(eng): Audio:" or "Stream #0:X: Audio:"
  const hasAudio = logMessages.some(msg =>
    msg.includes('Audio:') && msg.includes('Stream #0:')
  )

  console.log(`[Audio Detection] ${inputFileName}: ${hasAudio ? 'HAS' : 'NO'} audio`)
  return hasAudio
}
```

#### example版の修正

**ファイル**: `example/MovieEditor/src/export/exporter.ts`

クラスにオーディオ検出用のMapを追加：

```diff
 export class Exporter {
     private ffmpeg: FFmpeg;
     private projectId: string;
     private onProgress: (progress: ExportProgress) => void;
     private fontPath: string = '';
     private width: number;
     private height: number;
+    private inputHasAudio: Map<number, boolean> = new Map(); // Track which inputs have audio

     constructor(
         projectId: string,
         onProgress: (progress: ExportProgress) => void,
         width: number = 1920,
         height: number = 1080
     ) {
         this.ffmpeg = new FFmpeg();
         this.projectId = projectId;
         this.onProgress = onProgress;
         this.width = width;
         this.height = height;
     }
```

検出関数の実装：

```typescript
/**
 * Detect if a video input file has an audio stream
 * @param inputIndex - The FFmpeg input index (0, 1, 2...)
 * @returns Promise<boolean> - true if audio stream exists
 */
private async detectAudioStream(inputIndex: number, fileName: string): Promise<boolean> {
    // Capture FFmpeg log messages to detect audio streams
    const logMessages: string[] = [];
    const logHandler = ({ message }: { message: string }) => {
        logMessages.push(message);
    };

    this.ffmpeg.on('log', logHandler);

    try {
        // Run ffmpeg -i to get stream information (will "fail" but output stream info)
        await this.ffmpeg.exec(['-i', fileName, '-f', 'null', '-']);
    } catch (error) {
        // Expected to fail, we just want the log output
    }

    this.ffmpeg.off('log', logHandler);

    // Parse log messages to detect audio stream
    // Look for patterns like "Stream #0:1(eng): Audio:" or "Stream #X:Y: Audio:"
    const hasAudio = logMessages.some(msg =>
        msg.includes('Audio:') && msg.includes(`Stream #${inputIndex}:`)
    );

    console.log(`[Audio Detection] Input ${inputIndex} (${fileName}): ${hasAudio ? 'HAS' : 'NO'} audio`);
    return hasAudio;
}
```

### 2. exportVideo関数の修正

**ファイル**: `packages/app/src/lib/export/index.ts`

入力動画の読み込み後、オーディオ検出を実行：

```diff
   try {
     onProgress({ phase: 'loading', progress: 0, message: '動画を読み込んでいます...' })

     await ffmpeg.writeFile('input.webm', await fetchFile(videoBlob))

+    // Detect if input has audio stream
+    const hasAudio = await detectAudioStream(ffmpeg, 'input.webm')

     const hasTextOverlay = overlays.some(o => o.type === 'text')
```

FFmpegコマンド引数の条件分岐：

```diff
     const execArgs = [
       '-i', 'input.webm',
       ...args,
       '-c:v', 'libx264',
       '-preset', 'ultrafast',
     ]
     
-    execArgs.push(
-      '-c:a', 'aac',
-      '-b:a', '192k',
-      '-ar', '48000',
-      '-ac', '2'
-    )
+    // Only add audio codec options if input has audio
+    if (hasAudio) {
+      execArgs.push(
+        '-c:a', 'aac',
+        '-b:a', '192k',
+        '-ar', '48000',
+        '-ac', '2'
+      )
+    }
     
     execArgs.push('-y', 'output.mp4')

     await ffmpeg.exec(execArgs)
```

### 3. exportGif関数の修正

**ファイル**: `packages/app/src/lib/export/index.ts`

GIF生成時もオーディオ検出を追加（フィルター生成に必要）：

```diff
   try {
     onProgress({ phase: 'loading', progress: 0, message: '動画を読み込んでいます...' })

     await ffmpeg.writeFile('input.webm', await fetchFile(videoBlob))

+    // Detect if input has audio stream (not used for GIF but affects filter building)
+    const hasAudio = await detectAudioStream(ffmpeg, 'input.webm')

     const hasTextOverlay = overlays.some(o => o.type === 'text')
```

### 4. buildCutArgs関数の修正

**ファイル**: `packages/app/src/lib/export/index.ts`

カット機能使用時のオーディオ処理を条件分岐：

```diff
 function buildCutArgs(
   overlays: Overlay[],
   arrowFiles: ArrowFile[],
   videoWidth: number,
   videoHeight: number,
   duration: number,
   overlayTimings: OverlayTiming[] | undefined,
   cutRegions: CutRegion[],
   gifOptions?: { fps: number },
   cropRegion?: CropRegionParam | null,
+  hasAudio: boolean = true,
 ): { args: string[] } {
```

セグメントのトリム処理：

```diff
   // 1. Trim each keep segment
   for (let i = 0; i < n; i++) {
     const seg = segments[i]
     parts.push(`[0:v]trim=${seg.start}:${seg.end},setpts=PTS-STARTPTS[v${i}]`)
-    if (!isGif) {
+    // Only process audio if input has audio and not outputting GIF
+    if (!isGif && hasAudio) {
       parts.push(`[0:a]atrim=${seg.start}:${seg.end},asetpts=PTS-STARTPTS[a${i}]`)
     }
   }
```

セグメントの連結処理：

```diff
   // 2. Concat segments
-  if (isGif) {
+  if (isGif || !hasAudio) {
     const inputs = segments.map((_, i) => `[v${i}]`).join('')
     parts.push(`${inputs}concat=n=${n}:v=1:a=0[cv]`)
   } else {
     const inputs = segments.map((_, i) => `[v${i}][a${i}]`).join('')
     parts.push(`${inputs}concat=n=${n}:v=1:a=1[cv][ca]`)
   }
```

出力マッピング：

```diff
   const filterComplex = parts.join(';')

-  if (isGif) {
+  if (isGif || !hasAudio) {
     return { args: [...inputArgs, '-filter_complex', filterComplex, '-map', '[out]'] }
   }
   return { args: [...inputArgs, '-filter_complex', filterComplex, '-map', '[out]', '-map', '[ca]'] }
 }
```

### 5. example版のprocessTimeline修正

**ファイル**: `example/MovieEditor/src/export/exporter.ts`

入力動画の読み込み時にオーディオ検出を実行：

```diff
         for (const id of sourceFileIds) {
             const blob = await projectStore.getMediaFileBlob(this.projectId, id);
             const fileName = `vid_${inputCounter}.webm`;
             await this.ffmpeg.writeFile(fileName, await fetchFile(blob));
             
+            // Detect if this input has audio
+            const hasAudio = await this.detectAudioStream(inputCounter, fileName);
+            this.inputHasAudio.set(inputCounter, hasAudio);
             
             sourceIdToInputIndex.set(id, inputCounter);
             inputCounter++;
         }
```

フィルター構築時にオーディオ有無を渡す：

```diff
-        const filterComplex = this.buildFilterComplex(
+        // Check if ANY input has audio
+        const hasAnyAudio = Array.from(this.inputHasAudio.values()).some(v => v);
+        
+        const filterComplex = this.buildFilterComplex(
             segments,
             timeline,
             sourceIdToInputIndex,
             arrowIdToInputIndex,
+            hasAnyAudio
         );
```

FFmpegコマンド引数の条件分岐：

```diff
         args.push('-filter_complex', filterComplex);
         args.push('-map', '[outv]');
         
-        args.push('-map', '[outa]');
+        // Only map audio if inputs have audio
+        if (hasAnyAudio) {
+            args.push('-map', '[outa]');
+        }
         
         args.push(
             '-c:v', 'libx264',
             '-preset', 'ultrafast' // fast encoding for browser
         );
         
-        args.push('-c:a', 'aac');
+        // Only add audio codec if we have audio
+        if (hasAnyAudio) {
+            args.push('-c:a', 'aac');
+        }
         
         args.push('-shortest', outputFileName);
```

### 6. example版のbuildFilterComplex修正

**ファイル**: `example/MovieEditor/src/export/exporter.ts`

フィルターグラフ生成時のオーディオ処理を条件分岐：

```diff
     private buildFilterComplex(
         segments: TimelineSegment[],
         timeline: Timeline,
         sourceIdToInputIndex: Map<string, number>,
         arrowIdToInputIndex: Map<string, number>,
+        hasAnyAudio: boolean
     ): string {
         const filters: string[] = [];
         const segmentOutputs: string[] = [];
         const audioSegmentOutputs: string[] = [];
```

ギャップの処理：

```diff
             if (seg.type === 'gap') {
                 // Video gap: black color
                 filters.push(`color=c=black:s=${this.width}x${this.height}:d=${seg.duration}[${outV}]`);
-                // Audio gap: silence
-                filters.push(`anullsrc=r=44100:cl=stereo:d=${seg.duration}[${outA}]`);
+                // Audio gap: silence (only if we need audio)
+                if (hasAnyAudio) {
+                    filters.push(`anullsrc=r=44100:cl=stereo:d=${seg.duration}[${outA}]`);
+                }
             } else if (seg.type === 'video' && seg.clip) {
```

ビデオクリップのオーディオ処理：

```diff
-                // Audio Trim
-                filters.push(
-                    `[${inputIdx}:a]atrim=start=${seg.clip.sourceOffset}:duration=${seg.duration},asetpts=PTS-STARTPTS[${outA}]`
-                );
+                // Audio Trim (only if this input has audio)
+                if (hasAnyAudio) {
+                    const inputHasAudio = this.inputHasAudio.get(inputIdx);
+                    if (inputHasAudio) {
+                        filters.push(
+                            `[${inputIdx}:a]atrim=start=${seg.clip.sourceOffset}:duration=${seg.duration},asetpts=PTS-STARTPTS[${outA}]`
+                        );
+                    } else {
+                        // No audio in this input, generate silence
+                        filters.push(`anullsrc=r=44100:cl=stereo:d=${seg.duration}[${outA}]`);
+                    }
+                }
```

セグメント出力の収集：

```diff
             segmentOutputs.push(`[${outV}]`);
-            audioSegmentOutputs.push(`[${outA}]`);
+            if (hasAnyAudio) {
+                audioSegmentOutputs.push(`[${outA}]`);
+            }
         }
```

連結フィルターの条件分岐：

```diff
         // Concat
         const count = segments.length;
-        filters.push(
-            `${segmentOutputs.join('')}${audioSegmentOutputs.join('')} concat = n = ${count}: v = 1: a = 1[outv][outa]`
-        );
+        if (hasAnyAudio) {
+            filters.push(
+                `${segmentOutputs.join('')}${audioSegmentOutputs.join('')}concat=n=${count}:v=1:a=1[outv][outa]`
+            );
+        } else {
+            filters.push(
+                `${segmentOutputs.join('')}concat=n=${count}:v=1:a=0[outv]`
+            );
+        }

         return filters.join(';');
     }
```

## 動作の変更

### 修正前
- オーディオストリームがない動画をエクスポート → **エラー発生**
- FFmpegが存在しないオーディオストリームを参照してAbort

### 修正後
- オーディオストリームの有無を自動検出
- **オーディオあり**: 従来通り動画+オーディオを出力
- **オーディオなし**: ビデオのみを出力（エラーなし）
- **複数入力でオーディオが混在**: オーディオがない入力には無音を補完（example版）

## 対応するケース

1. **Windows環境での録画** - オーディオドライバーの問題でオーディオトラックがない場合
2. **マイクオフで録画** - ユーザーが意図的にマイクをオフにした場合
3. **ディスプレイオーディオのみ** - システムオーディオのみを録音した場合
4. **完全にオーディオなし** - 環境や設定によりオーディオが全く含まれない場合

## テスト方法

1. Windows環境またはマイクオフの状態で動画を録画
2. MP4エクスポートを実行
3. エラーなくビデオのみのMP4が出力されることを確認
4. GIFエクスポートを実行
5. エラーなくGIFが出力されることを確認

## 技術的な補足

### オーディオ検出の仕組み

FFmpegの`-i`オプションで入力ファイルを指定すると、ストリーム情報がログに出力されます：

```
Stream #0:0(eng): Video: vp9 (Profile 0), yuv420p(tv, bt709), 2560x1528
Stream #0:1(eng): Audio: opus, 48000 Hz, stereo
```

このログを解析して`Audio:`というキーワードの有無で判定しています。

### フィルターグラフの動作

**オーディオあり** (a=1):
```
[0:v]trim=...[v0];[0:a]atrim=...[a0];
[v0][a0]concat=n=1:v=1:a=1[outv][outa]
```

**オーディオなし** (a=0):
```
[0:v]trim=...[v0];
[v0]concat=n=1:v=1:a=0[outv]
```

## 関連ファイル

- `packages/app/src/lib/export/index.ts` - React版エクスポート機能
- `example/MovieEditor/src/export/exporter.ts` - プロトタイプ版エクスポート機能
- `packages/app/src/lib/recorder/index.ts` - 録画機能（マイク選択対応済み）
- `example/MovieEditor/src/recorder/recorder.ts` - プロトタイプ版録画機能

## まとめ

この修正により、オーディオトラックの有無に関わらず、すべての録画動画を正常にエクスポートできるようになりました。FFmpegのログを解析してオーディオストリームの存在を自動検出し、適切なフィルターグラフとコマンド引数を生成することで、柔軟な対応を実現しています。
