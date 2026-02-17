/**
 * Main Application Entry Point
 */

import './styles/index.css';
import { initProjectStore, loadEditData, saveEditData } from './storage/project-store.ts';
import { ProjectManagerUI } from './ui/project-manager.ts';
import { TimelineState } from './timeline/timeline-state.ts';
import { TimelineUI } from './timeline/timeline-ui.ts';
import { CanvasPreview } from './preview/canvas-preview.ts';
import { Recorder } from './recorder/recorder.ts';
import { createElement } from './utils.ts';
import { showAlert } from './ui/modal.ts';
import { PropertyPanel } from './ui/property-panel.ts';
import type { AppState } from './types.ts';

class App {
  private appState: AppState = {
    currentScreen: 'project-list',
    currentProjectId: null,
  };

  private projectManagerUI: ProjectManagerUI | null = null;
  private timelineState: TimelineState | null = null;
  // @ts-ignore - Used in renderEditor and closeProject
  private timelineUI: TimelineUI | null = null;
  private canvasPreview: CanvasPreview | null = null;
  private recorder: Recorder = new Recorder();
  private recordBtn: HTMLElement | null = null;
  private stopRecordBtn: HTMLElement | null = null;

  async init(): Promise<void> {
    await initProjectStore();
    this.render();
  }

  private render(): void {
    const app = document.getElementById('app')!;
    app.innerHTML = '';

    if (this.appState.currentScreen === 'project-list') {
      this.renderProjectList(app);
    } else if (this.appState.currentScreen === 'editor') {
      this.renderEditor(app);
    }
  }

  private renderProjectList(container: HTMLElement): void {
    // Header
    const header = createElement('div', 'h-16 bg-editor-surface border-b border-editor-border flex items-center px-6 gap-4 flex-shrink-0', container);
    const title = createElement('div', 'text-2xl font-semibold text-blue-400', header);
    title.textContent = '🎬 Movie Editor';

    // Project manager
    this.projectManagerUI = new ProjectManagerUI(container, (projectId) => {
      this.openProject(projectId);
    });
    this.projectManagerUI.render();
  }

  private async renderEditor(container: HTMLElement): Promise<void> {
    if (!this.appState.currentProjectId) return;

    // Main Flex Column Layout
    const mainLayout = createElement('div', 'flex flex-col h-full w-full bg-editor-bg overflow-hidden', container);

    // --- 1. Header ---
    const header = createElement('div', 'h-14 bg-editor-surface border-b border-editor-border flex items-center px-4 gap-4 flex-shrink-0', mainLayout);

    const backBtn = createElement('button', 'px-3 py-1.5 bg-editor-elevated hover:bg-gray-700 text-gray-300 rounded text-sm transition-colors', header);
    backBtn.textContent = '← 一覧';
    backBtn.onclick = () => this.closeProject();

    const title = createElement('div', 'text-lg font-semibold text-blue-400 mr-auto', header);
    title.textContent = 'Movie Editor';

    // Header Actions
    const importBtn = createElement('button', 'px-3 py-1.5 bg-editor-elevated hover:bg-gray-700 text-gray-300 rounded text-sm transition-colors', header);
    importBtn.textContent = '📁 動画追加';
    importBtn.onclick = () => this.handleImportVideo();

    this.recordBtn = createElement('button', 'px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors', header);
    this.recordBtn.textContent = '⏺ 録画';
    this.recordBtn.onclick = () => this.handleStartRecording();

    this.stopRecordBtn = createElement('button', 'px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded text-sm transition-colors hidden', header);
    this.stopRecordBtn.textContent = '⏹ 停止';
    this.stopRecordBtn.onclick = () => this.handleStopRecording();

    const exportBtn = createElement('button', 'px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors', header);
    exportBtn.textContent = '💾 書き出し';
    exportBtn.onclick = () => this.handleExport();


    // --- 2. Preview Area (Flex-1, Centered) ---
    const previewArea = createElement('div', 'flex-1 bg-black relative overflow-hidden flex flex-col', mainLayout);

    // Canvas Container
    const canvasContainer = createElement('div', 'flex-1 relative flex items-center justify-center overflow-hidden', previewArea);
    const canvas = createElement('canvas', 'max-w-full max-h-full object-contain', canvasContainer) as HTMLCanvasElement;
    canvas.width = 1920;
    canvas.height = 1080;

    // Preview Controls (Bottom of Preview Area)
    const previewControls = createElement('div', 'h-10 border-t border-editor-border bg-editor-surface flex items-center justify-center gap-4 flex-shrink-0', previewArea);
    this.renderPreviewControls(previewControls);


    // --- 3. Toolbar & Properties (Horizontal Bar) ---
    const toolbarArea = createElement('div', 'h-14 bg-editor-surface border-y border-editor-border flex items-center px-4 gap-4 flex-shrink-0 z-10', mainLayout);

    // Left: Tools
    this.renderToolbar(toolbarArea);

    // Separator
    createElement('div', 'w-px h-8 bg-editor-border mx-2', toolbarArea);

    // Right: Properties (Flex-1)
    const propertyContainer = createElement('div', 'flex-1 h-full overflow-hidden', toolbarArea);


    // --- 4. Timeline (Fixed Height) ---
    const timelineArea = createElement('div', 'h-80 flex-shrink-0 bg-editor-bg relative border-t border-editor-border', mainLayout);

    // Load Data & Initialize
    const editData = await loadEditData(this.appState.currentProjectId);
    this.timelineState = new TimelineState(editData.timeline);

    // Initialize Components
    this.timelineUI = new TimelineUI(timelineArea, this.timelineState);
    this.canvasPreview = new CanvasPreview(canvas, this.timelineState, this.appState.currentProjectId);

    // Initialize Property Panel in the horizontal bar
    new PropertyPanel(propertyContainer, this.timelineState);

    // Events & Auto-save
    this.timelineState.on('clipAdded', () => this.saveCurrentProject());
    this.timelineState.on('clipRemoved', () => this.saveCurrentProject());
    this.timelineState.on('clipUpdated', () => this.updateState());
    this.timelineState.on('selectionChanged', () => this.updateToolbarState());
    this.timelineState.on('trackUpdated', () => this.render());

    // Initial state
    this.timelineState.setCurrentTime(0);
    this.updateToolbarState();

    // Resize Handler
    const fitCanvas = () => {
      // Optional: resizing logic if needed, but CSS object-contain usually handles it
    };
    window.addEventListener('resize', fitCanvas);
  }



  private renderToolbar(toolbar: HTMLElement): void {
    const addTextBtn = createElement('button', 'px-3 py-1.5 bg-editor-elevated hover:bg-gray-700 text-gray-300 rounded-lg transition-colors text-sm', toolbar);
    addTextBtn.textContent = 'T テキスト';
    addTextBtn.onclick = () => this.handleAddOverlay('text');

    const addArrowBtn = createElement('button', 'px-3 py-1.5 bg-editor-elevated hover:bg-gray-700 text-gray-300 rounded-lg transition-colors text-sm', toolbar);
    addArrowBtn.textContent = '↗ 矢印';
    addArrowBtn.onclick = () => this.handleAddOverlay('arrow');

    const addRectBtn = createElement('button', 'px-3 py-1.5 bg-editor-elevated hover:bg-gray-700 text-gray-300 rounded-lg transition-colors text-sm', toolbar);
    addRectBtn.textContent = '□ 矩形';
    addRectBtn.onclick = () => this.handleAddOverlay('rect');

    createElement('div', 'w-px h-6 bg-gray-700 mx-1', toolbar);

    const splitBtn = createElement('button', 'px-3 py-1.5 bg-editor-elevated hover:bg-gray-700 text-gray-300 rounded-lg transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed', toolbar);
    splitBtn.textContent = '✂ 分割';
    splitBtn.id = 'toolbar-split-btn';
    splitBtn.onclick = () => this.handleSplitClip();

    const deleteBtn = createElement('button', 'px-3 py-1.5 bg-editor-elevated hover:bg-red-900/50 text-red-300 rounded-lg transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed', toolbar);
    deleteBtn.textContent = '🗑️ 削除';
    deleteBtn.id = 'toolbar-delete-btn';
    deleteBtn.onclick = () => this.handleDeleteClip();
  }

  private renderPreviewControls(controls: HTMLElement): void {
    const rewindBtn = createElement('button', 'w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-lg transition-colors text-white', controls);
    rewindBtn.textContent = '⏮';
    rewindBtn.title = '先頭に戻る';
    rewindBtn.onclick = () => this.handleRewindToStart();

    const prevFrameBtn = createElement('button', 'w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-lg transition-colors text-white', controls);
    prevFrameBtn.textContent = '◀';
    prevFrameBtn.title = '前フレーム';
    prevFrameBtn.onclick = () => this.handlePrevFrame();

    const playBtn = createElement('button', 'w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-lg transition-colors text-white', controls);
    playBtn.textContent = '▶';
    playBtn.title = '再生/停止';
    playBtn.onclick = () => this.handleTogglePlay(playBtn);

    const nextFrameBtn = createElement('button', 'w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-lg transition-colors text-white', controls);
    nextFrameBtn.textContent = '▶';
    nextFrameBtn.title = '次フレーム';
    nextFrameBtn.onclick = () => this.handleNextFrame();
  }

  private async openProject(projectId: string): Promise<void> {
    this.appState.currentProjectId = projectId;
    this.appState.currentScreen = 'editor';
    this.render();
  }

  private async closeProject(): Promise<void> {
    if (this.timelineState && this.appState.currentProjectId) {
      await this.saveCurrentProject();
    }

    this.canvasPreview?.destroy();
    this.canvasPreview = null;
    this.timelineUI = null;
    this.timelineState = null;

    this.appState.currentProjectId = null;
    this.appState.currentScreen = 'project-list';
    this.render();
  }

  private async saveCurrentProject(): Promise<void> {
    if (!this.timelineState || !this.appState.currentProjectId) return;

    await saveEditData(this.appState.currentProjectId, {
      projectId: this.appState.currentProjectId,
      timeline: this.timelineState.getTimeline(),
    });
  }

  private handleImportVideo(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*';
    input.onchange = async () => {
      if (input.files && input.files[0]) {
        await this.importVideoFile(input.files[0]);
      }
    };
    input.click();
  }

  private async importVideoFile(file: File): Promise<void> {
    if (!this.appState.currentProjectId || !this.timelineState) return;

    const { addMediaFile } = await import('./storage/project-store.ts');
    const mediaInfo = await addMediaFile(this.appState.currentProjectId, file);

    // Add to timeline
    const videoTrack = this.timelineState.getTracks().find((t) => t.type === 'video') ||
      this.timelineState.addTrack('video', 'Video Track');

    this.timelineState.addClip(
      videoTrack.id,
      'video',
      0,
      mediaInfo.durationSec,
      mediaInfo.id,
      {}
    );
  }

  private async handleStartRecording(): Promise<void> {
    try {
      await this.recorder.startRecording({ includeAudio: true, includeMicrophone: true });

      // Toggle buttons
      if (this.recordBtn) this.recordBtn.classList.add('hidden');
      if (this.stopRecordBtn) this.stopRecordBtn.classList.remove('hidden');

      await showAlert('録画を開始しました', '「⏹ 録画停止」ボタンをクリックして録画を終了してください。');
    } catch (error: any) {
      console.error('Recording failed:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      await showAlert('録画の開始に失敗しました', errorMessage);
    }
  }

  private async handleStopRecording(): Promise<void> {
    console.log('=== handleStopRecording called ===');
    try {
      console.log('Calling recorder.stopRecording()...');
      const { blob, duration } = await this.recorder.stopRecording();
      console.log('Recording stopped, blob size:', blob.size, 'duration:', duration);

      // Toggle buttons back
      if (this.recordBtn) this.recordBtn.classList.remove('hidden');
      if (this.stopRecordBtn) this.stopRecordBtn.classList.add('hidden');

      if (!this.appState.currentProjectId || !this.timelineState) {
        console.error('Missing project ID or timeline state');
        return;
      }

      // Save recorded video to OPFS with manual duration
      console.log('Saving to OPFS...');
      const { saveFile } = await import('./storage/opfs.ts');
      const mediaId = (await import('./utils.ts')).generateId();
      const fileName = `media-${mediaId}.webm`;  // Use consistent naming format
      await saveFile(this.appState.currentProjectId, fileName, blob);

      // Create media info manually (skip getVideoMetadata since WebM duration is Infinity)
      const mediaInfo = {
        id: mediaId,
        name: `recording-${Date.now()}.webm`,  // Display name
        type: 'video' as const,
        durationSec: duration, // Use manual duration
        width: 1920,
        height: 1080,
        sizeBytes: blob.size,
      };

      // Update project
      const project = (await import('./storage/project-store.ts')).getProject(this.appState.currentProjectId);
      if (project) {
        project.mediaFiles.push(mediaInfo);
        await (await import('./storage/project-store.ts')).updateProject(this.appState.currentProjectId, {
          mediaFiles: project.mediaFiles
        });
      }

      console.log('Media info:', mediaInfo);

      // Add to timeline
      const videoTrack = this.timelineState.getTracks().find((t) => t.type === 'video') ||
        this.timelineState.addTrack('video', 'Video Track');

      console.log('Adding clip to timeline...');
      this.timelineState.addClip(
        videoTrack.id,
        'video',
        0,
        mediaInfo.durationSec,
        mediaInfo.id,
        {}
      );
      console.log('Clip added successfully');

      await showAlert('録画が完了しました', `動画をタイムラインに追加しました（${(blob.size / 1024 / 1024).toFixed(2)} MB、${duration.toFixed(1)}秒）`);
    } catch (error: any) {
      console.error('Stop recording failed:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      await showAlert('録画の停止に失敗しました', errorMessage);

      // Reset buttons on error
      if (this.recordBtn) this.recordBtn.classList.remove('hidden');
      if (this.stopRecordBtn) this.stopRecordBtn.classList.add('hidden');
    }
  }

  private handleAddOverlay(type: 'text' | 'arrow' | 'rect'): void {
    if (!this.timelineState) return;

    // Find all overlay tracks
    const tracks = this.timelineState.getTracks().filter((t) => t.type === 'overlay');
    if (tracks.length === 0) {
      // Should not happen with new init logic, but fallback
      this.timelineState.addTrack('overlay', 'Overlay 1');
    }

    // Default to the last overlay track (Track 4 - Topmost)
    // Or find one that is empty at current time?
    // For now, let's use the last one (highest Z-index usually) to ensure visibility
    const targetTrack = tracks[tracks.length - 1];

    const currentTime = this.timelineState.getCurrentTime();
    let properties;
    if (type === 'text') {
      properties = { text: 'Sample Text', fontSize: 32, fontColor: '#ffffff', posX: 100, posY: 100 };
    } else if (type === 'arrow') {
      properties = { x1: 100, y1: 100, x2: 200, y2: 200, arrowColor: '#ff0000', arrowWidth: 3 };
    } else {
      properties = { x: 100, y: 100, width: 200, height: 150, strokeColor: '#00ff00', strokeWidth: 2 };
    }

    this.timelineState.addClip(targetTrack.id, type, currentTime, 5, 'overlay', properties);
  }
  private handleSplitClip(): void {
    if (!this.timelineState) return;
    const selectedClipId = this.timelineState.getSelectedClipId();
    if (!selectedClipId) return;

    const currentTime = this.timelineState.getCurrentTime();
    this.timelineState.splitClip(selectedClipId, currentTime);
  }

  private handleDeleteClip(): void {
    if (!this.timelineState) return;
    const selectedClipId = this.timelineState.getSelectedClipId();
    if (selectedClipId) {
      this.timelineState.removeClip(selectedClipId);
      this.timelineState.selectClip(null); // Clear selection
    }
  }

  private updateToolbarState(): void {
    if (!this.timelineState) return;
    const selectedClipId = this.timelineState.getSelectedClipId();

    const splitBtn = document.getElementById('toolbar-split-btn') as HTMLButtonElement;
    const deleteBtn = document.getElementById('toolbar-delete-btn') as HTMLButtonElement;

    if (splitBtn) splitBtn.disabled = !selectedClipId;
    if (deleteBtn) deleteBtn.disabled = !selectedClipId;
  }

  private updateState(): void {
    this.saveCurrentProject();
    // Also trigger preview update if needed (though CanvasPreview might handle it)
    // this.canvasPreview?.render(); 
  }

  private handleTogglePlay(button: HTMLElement): void {
    if (!this.timelineState) return;

    const isPlaying = this.timelineState.getIsPlaying();
    this.timelineState.setPlaying(!isPlaying);
    button.textContent = isPlaying ? '▶' : '⏸';
  }

  private handleRewindToStart(): void {
    if (!this.timelineState) return;
    this.timelineState.setCurrentTime(0);
  }

  private handlePrevFrame(): void {
    if (!this.timelineState) return;
    const fps = this.timelineState.getTimeline().fps;
    const newTime = this.timelineState.getCurrentTime() - 1 / fps;
    this.timelineState.setCurrentTime(Math.max(0, newTime));
  }

  private handleNextFrame(): void {
    if (!this.timelineState) return;
    const fps = this.timelineState.getTimeline().fps;
    const newTime = this.timelineState.getCurrentTime() + 1 / fps;
    this.timelineState.setCurrentTime(newTime);
  }

  private async handleExport(): Promise<void> {
    if (!this.timelineState || !this.appState.currentProjectId) return;

    // Create modal for export progress
    const overlay = createElement('div', 'fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[1000]', document.body);
    const modal = createElement('div', 'bg-editor-surface border border-editor-border rounded-xl p-6 max-w-md w-11/12 shadow-2xl', overlay);

    const title = createElement('div', 'text-xl font-semibold mb-4', modal);
    title.textContent = '動画をエクスポート中...';

    const progressContainer = createElement('div', 'mt-5', modal);

    const progressBar = createElement('div', 'w-full h-2 bg-editor-elevated rounded-full overflow-hidden', progressContainer);

    const progressFill = createElement('div', 'h-full bg-blue-600 transition-all duration-300', progressBar);
    progressFill.style.width = '0%';

    const progressText = createElement('div', 'text-sm text-gray-400 mt-2', progressContainer);
    progressText.textContent = '準備中...';

    try {
      const { Exporter } = await import('./export/exporter.ts');
      const exporter = new Exporter(this.appState.currentProjectId, (progress) => {
        progressFill.style.width = `${progress.progress}%`;
        progressText.textContent = progress.message;
      }, 1920, 1080); // Default Full HD export

      const blob = await exporter.export(this.timelineState.getTimeline());

      // Download the file
      // Download the file
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `movie-${Date.now()}.mp4`;
      a.click();

      // Update modal to show success and manual download button
      title.textContent = 'エクスポート完了！';
      progressText.textContent = 'ダウンロードが開始されました';
      progressFill.style.width = '100%';
      progressFill.classList.remove('bg-blue-600');
      progressFill.classList.add('bg-green-500');

      const actionContainer = createElement('div', 'mt-6 flex justify-end gap-3', modal);

      const downloadBtn = createElement('button', 'px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded text-white text-sm font-medium', actionContainer);
      downloadBtn.textContent = '再ダウンロード';
      downloadBtn.onclick = () => {
        a.click();
      };

      const closeBtn = createElement('button', 'px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-white text-sm', actionContainer);
      closeBtn.textContent = '閉じる';
      closeBtn.onclick = () => {
        URL.revokeObjectURL(url);
        overlay.remove();
      };


    } catch (error) {
      console.error('Export failed:', error);
      overlay.remove();
      await showAlert('エクスポートに失敗しました', String(error));
    }
  }

}

// Initialize app
const app = new App();
app.init().catch(console.error);
