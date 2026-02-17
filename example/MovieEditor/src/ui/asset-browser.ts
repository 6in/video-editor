import { createElement, formatTime } from '../utils.ts';
import { getProject } from '../storage/project-store.ts';
import type { MediaFileInfo } from '../types.ts';

export class AssetBrowser {
    private container: HTMLElement;
    private currentProjectId: string;

    constructor(container: HTMLElement, projectId: string) {
        this.container = container;
        this.currentProjectId = projectId;
        this.render();
    }

    render(): void {
        this.container.innerHTML = '';

        // Content Area (List)
        const listContainer = createElement('div', 'overflow-y-auto p-2 h-full', this.container);

        const project = getProject(this.currentProjectId);
        if (!project || project.mediaFiles.length === 0) {
            const empty = createElement('div', 'text-xs text-gray-500 text-center mt-4', listContainer);
            empty.textContent = 'メディアファイルがありません\nファイルをドロップしてインポート';
            return;
        }

        // Render File List
        project.mediaFiles.forEach(file => {
            this.renderFileItem(listContainer, file);
        });
    }

    private renderFileItem(parent: HTMLElement, file: MediaFileInfo): void {
        const item = createElement('div', 'flex items-center gap-3 p-2 hover:bg-white/5 rounded cursor-pointer group', parent);

        // Icon
        const icon = createElement('div', 'w-8 h-8 rounded bg-gray-700 flex items-center justify-center text-xs', item);
        icon.textContent = file.type === 'video' ? '🎬' : '🎵';

        // Info
        const info = createElement('div', 'flex-1 min-w-0', item);
        const name = createElement('div', 'text-sm text-gray-300 truncate', info);
        name.textContent = file.name;

        const details = createElement('div', 'text-xs text-gray-500 flex gap-2', info);
        details.textContent = `${formatTime(file.durationSec)} • ${file.type}`;
    }
}
