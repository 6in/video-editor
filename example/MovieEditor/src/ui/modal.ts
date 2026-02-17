/**
 * Modal Component - Custom modal dialogs
 */

import { createElement } from '../utils.ts';

export type ModalType = 'prompt' | 'confirm' | 'alert';

export interface ModalOptions {
    title: string;
    message?: string;
    type: ModalType;
    defaultValue?: string;
    confirmText?: string;
    cancelText?: string;
}

export class Modal {
    private overlay: HTMLElement | null = null;
    private resolve: ((value: string | boolean | null) => void) | null = null;

    show(options: ModalOptions): Promise<string | boolean | null> {
        return new Promise((resolve) => {
            this.resolve = resolve;
            this.render(options);
        });
    }

    private render(options: ModalOptions): void {
        // Create overlay
        this.overlay = createElement('div', 'fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[1000] animate-in fade-in duration-200', document.body);

        // Create modal
        const modal = createElement('div', 'bg-editor-surface border border-editor-border rounded-xl p-6 max-w-md w-11/12 shadow-2xl animate-in zoom-in-95 duration-200', this.overlay);

        // Title
        const title = createElement('h2', 'text-xl font-semibold mb-4', modal);
        title.textContent = options.title;

        // Message
        if (options.message) {
            const message = createElement('p', 'text-gray-300 mb-6', modal);
            message.textContent = options.message;
        }

        // Input for prompt
        let input: HTMLInputElement | null = null;
        if (options.type === 'prompt') {
            input = createElement('input', 'w-full px-4 py-2 bg-editor-elevated border border-editor-border rounded-lg text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-6', modal) as HTMLInputElement;
            input.type = 'text';
            input.value = options.defaultValue || '';
            input.placeholder = '入力してください...';

            // Focus input
            setTimeout(() => input?.focus(), 100);

            // Enter key to confirm
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    this.close(input?.value || '');
                } else if (e.key === 'Escape') {
                    this.close(null);
                }
            });
        }

        // Actions
        const actions = createElement('div', 'flex gap-3 justify-end', modal);

        if (options.type !== 'alert') {
            const cancelBtn = createElement('button', 'px-4 py-2 bg-editor-elevated hover:bg-gray-700 text-gray-300 rounded-lg transition-colors', actions);
            cancelBtn.textContent = options.cancelText || 'キャンセル';
            cancelBtn.onclick = () => this.close(options.type === 'confirm' ? false : null);
        }

        const confirmBtn = createElement('button', 'px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium', actions);
        confirmBtn.textContent = options.confirmText || (options.type === 'confirm' ? 'OK' : options.type === 'alert' ? '閉じる' : '作成');
        confirmBtn.onclick = () => {
            if (options.type === 'prompt') {
                this.close(input?.value || '');
            } else if (options.type === 'confirm') {
                this.close(true);
            } else {
                this.close(null);
            }
        };

        // Click overlay to close
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) {
                this.close(options.type === 'confirm' ? false : null);
            }
        });

        // Escape key to close
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                this.close(options.type === 'confirm' ? false : null);
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);
    }

    private close(value: string | boolean | null): void {
        if (this.overlay) {
            this.overlay.classList.add('animate-out', 'fade-out', 'duration-150');
            setTimeout(() => {
                this.overlay?.remove();
                this.overlay = null;
            }, 150);
        }

        if (this.resolve) {
            this.resolve(value);
            this.resolve = null;
        }
    }
}

// Singleton instance
const modal = new Modal();

export async function showPrompt(title: string, defaultValue: string = ''): Promise<string | null> {
    const result = await modal.show({
        title,
        type: 'prompt',
        defaultValue,
    });
    return result as string | null;
}

export async function showConfirm(title: string, message?: string): Promise<boolean> {
    const result = await modal.show({
        title,
        message,
        type: 'confirm',
    });
    return result as boolean;
}

export async function showAlert(title: string, message?: string): Promise<void> {
    await modal.show({
        title,
        message,
        type: 'alert',
    });
}
