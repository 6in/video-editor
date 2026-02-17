/**
 * Project Manager UI - lists and manages projects
 */

import { createElement } from '../utils.ts';
import * as projectStore from '../storage/project-store.ts';
import { showPrompt, showConfirm } from './modal.ts';
import type { Project } from '../types.ts';

export class ProjectManagerUI {
    private container: HTMLElement;
    private onOpenProject: (projectId: string) => void;

    constructor(container: HTMLElement, onOpenProject: (projectId: string) => void) {
        this.container = container;
        this.onOpenProject = onOpenProject;
    }

    render(): void {
        this.container.innerHTML = '';
        this.container.className = 'flex-1 overflow-auto';

        const projectList = createElement('div', 'max-w-7xl mx-auto p-8', this.container);

        // Header
        const header = createElement('div', 'flex justify-between items-center mb-8', projectList);
        const title = createElement('h1', 'text-3xl font-bold text-gray-100', header);
        title.textContent = 'プロジェクト';

        const createBtn = createElement('button', 'px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2', header);
        createBtn.innerHTML = '<span class="text-xl">+</span> 新規プロジェクト';
        createBtn.onclick = () => this.handleCreateProject();

        // Projects grid
        const grid = createElement('div', 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6', projectList);

        const projects = projectStore.listProjects();

        if (projects.length === 0) {
            const empty = createElement('div', 'col-span-full text-center py-20 text-gray-400', grid);
            empty.textContent = 'プロジェクトがありません。新規作成してください。';
        } else {
            projects.forEach((project) => this.renderProjectCard(grid, project));
        }
    }

    private renderProjectCard(parent: HTMLElement, project: Project): void {
        const card = createElement('div', 'bg-editor-surface border border-editor-border rounded-xl p-6 hover:border-blue-500 hover:shadow-lg transition-all cursor-pointer group', parent);
        card.onclick = () => this.onOpenProject(project.id);

        const name = createElement('div', 'text-lg font-semibold mb-2 text-gray-100 group-hover:text-blue-400 transition-colors', card);
        name.textContent = project.name;

        const date = new Date(project.updatedAt);
        const meta = createElement('div', 'text-sm text-gray-400 mb-1', card);
        meta.textContent = `更新: ${date.toLocaleDateString('ja-JP')} ${date.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}`;

        const mediaCount = createElement('div', 'text-sm text-gray-400 mb-4', card);
        mediaCount.textContent = `動画: ${project.mediaFiles.length}個`;

        const actions = createElement('div', 'flex gap-2 pt-4 border-t border-editor-border', card);

        const deleteBtn = createElement('button', 'px-3 py-1.5 bg-editor-elevated hover:bg-red-600 text-gray-300 hover:text-white rounded-lg text-sm transition-colors', actions);
        deleteBtn.textContent = '🗑 削除';
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            this.handleDeleteProject(project);
        };
    }

    private async handleCreateProject(): Promise<void> {
        const name = await showPrompt('プロジェクト名を入力してください', '新規プロジェクト');
        if (!name) return;

        await projectStore.createProject(name);
        this.render();
    }

    private async handleDeleteProject(project: Project): Promise<void> {
        const confirmed = await showConfirm(
            `プロジェクト "${project.name}" を削除しますか？`,
            'この操作は取り消せません。'
        );
        if (!confirmed) return;

        await projectStore.deleteProjectById(project.id);
        this.render();
    }
}
