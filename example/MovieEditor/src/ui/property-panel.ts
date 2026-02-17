
import { createElement } from '../utils.ts';
import { TimelineState } from '../timeline/timeline-state.ts';
import type { Clip, ClipProperties, ClipType } from '../types.ts';

export class PropertyPanel {
    private container: HTMLElement;
    private timelineState: TimelineState;
    private contentContainer: HTMLElement;
    private selectedClipId: string | null = null;

    constructor(container: HTMLElement, timelineState: TimelineState) {
        this.container = container;
        this.timelineState = timelineState;
        this.contentContainer = createElement('div', 'flex flex-row gap-4 items-center h-full px-4 overflow-x-auto text-white', container);

        this.timelineState.on('selectionChanged', (e) => {
            this.selectedClipId = e.detail.clipId;
            this.render();
        });

        this.timelineState.on('clipUpdated', (e) => {
            if (e.detail.clip.id === this.selectedClipId) {
                if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
                    this.render();
                }
            }
        });

        this.render();
    }

    private render(): void {
        this.contentContainer.innerHTML = '';

        if (!this.selectedClipId) {
            const empty = createElement('div', 'text-gray-500 text-sm italic', this.contentContainer);
            empty.textContent = 'アイテム未選択';
            return;
        }

        const clip = this.timelineState.getClip(this.selectedClipId);
        if (!clip) return;

        // Label for current Type
        const typeLabel = createElement('div', 'text-xs font-bold text-gray-400 mr-2 uppercase tracking-wider', this.contentContainer);
        typeLabel.textContent = this.getClipTypeName(clip.type);

        // Render fields based on type
        if (clip.type === 'text') {
            this.renderTextFields(clip);
        } else if (clip.type === 'arrow') {
            this.renderArrowFields(clip);
        } else if (clip.type === 'rect') {
            this.renderRectFields(clip);
        }
    }

    private getClipTypeName(type: ClipType): string {
        switch (type) {
            case 'text': return 'TEXT';
            case 'arrow': return 'ARROW';
            case 'rect': return 'RECT';
            case 'video': return 'VIDEO';
            case 'audio': return 'AUDIO';
            default: return 'PROP';
        }
    }

    private renderTextFields(clip: Clip): void {
        const p = clip.properties;

        this.createTextInput('内容', p.text || '', (val) => this.update(clip.id, { text: val }), 'w-32');
        this.createNumberInput('サイズ', p.fontSize || 24, (val) => this.update(clip.id, { fontSize: val }));
        this.createColorInput('色', p.fontColor || '#ffffff', (val) => this.update(clip.id, { fontColor: val }));

        this.createSeparator();

        this.createNumberInput('X', p.posX || 0, (val) => this.update(clip.id, { posX: val }));
        this.createNumberInput('Y', p.posY || 0, (val) => this.update(clip.id, { posY: val }));
    }

    private renderArrowFields(clip: Clip): void {
        const p = clip.properties;

        this.createColorInput('色', p.arrowColor || '#ff0000', (val) => this.update(clip.id, { arrowColor: val }));
        this.createNumberInput('太さ', p.arrowWidth || 3, (val) => this.update(clip.id, { arrowWidth: val }));

        this.createSeparator();

        // Coordinates might be too much for horizontal toolbar, maybe condense or group?
        // Let's hide them for now or make them very compact. Interaction is preferred.
        // Or just X1/Y1 ...
        // Let's keep them but compact.
        this.createNumberInput('X1', p.x1 || 0, (val) => this.update(clip.id, { x1: val }));
        this.createNumberInput('Y1', p.y1 || 0, (val) => this.update(clip.id, { y1: val }));
        this.createNumberInput('X2', p.x2 || 0, (val) => this.update(clip.id, { x2: val }));
        this.createNumberInput('Y2', p.y2 || 0, (val) => this.update(clip.id, { y2: val }));
    }

    private renderRectFields(clip: Clip): void {
        const p = clip.properties;

        this.createColorInput('線', p.strokeColor || '#00ff00', (val) => this.update(clip.id, { strokeColor: val }));
        this.createNumberInput('太さ', p.strokeWidth || 2, (val) => this.update(clip.id, { strokeWidth: val }));
        this.createColorInput('塗', p.fillColor || '', (val) => this.update(clip.id, { fillColor: val }));

        this.createSeparator();

        this.createNumberInput('X', p.x || 0, (val) => this.update(clip.id, { x: val }));
        this.createNumberInput('Y', p.y || 0, (val) => this.update(clip.id, { y: val }));
        this.createNumberInput('W', p.width || 100, (val) => this.update(clip.id, { width: val }));
        this.createNumberInput('H', p.height || 100, (val) => this.update(clip.id, { height: val }));
    }

    // --- Helpers ---

    private update(clipId: string, updates: Partial<ClipProperties>): void {
        const clip = this.timelineState.getClip(clipId);
        if (!clip) return;
        this.timelineState.updateClip(clipId, { properties: { ...clip.properties, ...updates } });
    }

    private createSeparator(): void {
        createElement('div', 'w-px h-6 bg-gray-700 mx-2 flex-shrink-0', this.contentContainer);
    }

    private createLabel(text: string, parent: HTMLElement): void {
        const label = createElement('span', 'text-xs text-gray-400 whitespace-nowrap mr-2', parent);
        label.textContent = text;
    }

    // Replaced TextArea with TextInput for single line toolbar editing (double click canvas for multiline)
    private createTextInput(label: string, value: string, onChange: (val: string) => void, widthClass = 'w-24'): void {
        const wrapper = createElement('div', 'flex items-center', this.contentContainer);
        if (label) this.createLabel(label, wrapper);

        const input = createElement('input', `${widthClass} bg-gray-800 text-white px-2 py-1 rounded border border-gray-700 text-xs focus:outline-none focus:border-blue-500`, wrapper) as HTMLInputElement;
        input.type = 'text';
        input.value = value;
        input.oninput = () => onChange(input.value);
    }

    private createNumberInput(label: string, value: number, onChange: (val: number) => void): void {
        const wrapper = createElement('div', 'flex items-center', this.contentContainer);
        if (label) this.createLabel(label, wrapper);

        const input = createElement('input', 'w-16 bg-gray-800 text-white px-2 py-1 rounded border border-gray-700 text-xs focus:outline-none focus:border-blue-500', wrapper) as HTMLInputElement;
        input.type = 'number';
        input.value = String(value);
        input.oninput = () => onChange(parseFloat(input.value));
    }

    private createColorInput(label: string, value: string, onChange: (val: string) => void): void {
        const wrapper = createElement('div', 'flex items-center gap-1', this.contentContainer);
        if (label) this.createLabel(label, wrapper);

        const div = createElement('div', 'relative w-6 h-6 rounded border border-gray-600 overflow-hidden cursor-pointer', wrapper);
        div.style.backgroundColor = value;

        const input = createElement('input', 'absolute -top-2 -left-2 w-10 h-10 opacity-0 cursor-pointer', div) as HTMLInputElement;
        input.type = 'color';
        input.value = value;
        input.oninput = () => {
            div.style.backgroundColor = input.value;
            onChange(input.value);
        };
    }
}
