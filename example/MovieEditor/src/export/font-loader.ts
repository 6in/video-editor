/**
 * Font Loader - Manages font loading for FFmpeg text rendering
 */

import type { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';

/**
 * Loads a font file into FFmpeg's virtual filesystem
 * @param ffmpeg - FFmpeg instance
 * @returns Path to the loaded font in FFmpeg FS
 */
export async function loadFontToFFmpeg(ffmpeg: FFmpeg): Promise<string> {
    // Use Noto Sans JP for Japanese support
    // Note: Using a direct TTF/OTF file URL.
    // Use local font file to ensure availability. We use the full OTF to support all glyphs.
    const fontUrl = new URL('/fonts/NotoSansJP-Regular.otf', window.location.origin).href;

    try {
        const response = await fetch(fontUrl);
        if (!response.ok) {
            throw new Error(`Failed to fetch font: ${response.statusText}`);
        }
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength === 0) {
            throw new Error('Font buffer is empty');
        }
        const fontData = new Uint8Array(buffer);
        console.log(`[FontLoader] Downloaded ${fontData.byteLength} bytes`);

        // Debug: Check header (as hex to see binary)
        const headerHex = Array.from(fontData.slice(0, 16)).map(b => b.toString(16).padStart(2, '0')).join(' ');
        console.log('[FontLoader] First 16 bytes (hex):', headerHex);

        // Check for HTML header via text decode
        const header = new TextDecoder().decode(fontData.slice(0, 50));
        if (header.includes('<!DOCTYPE html>') || header.includes('<html')) {
            console.error('[FontLoader] ERROR: Got HTML instead of Font! Path might be wrong.');
            throw new Error('Invalid font file (HTML response)');
        }

        // Use .otf extension as we confirmed it is OTF
        const fontPath = 'NotoSansJP-Regular.otf';
        await ffmpeg.writeFile(fontPath, fontData);

        console.log('[FontLoader] Font loaded successfully:', fontPath);
        return fontPath;
    } catch (error) {
        console.error('[FontLoader] Failed to load font:', error);
        // Fallback: return empty string, FFmpeg will use default font
        return '';
    }
}

/**
 * Escapes text for use in FFmpeg drawtext filter
 * FFmpeg requires special characters to be escaped
 */
export function escapeTextForFFmpeg(text: string): string {
    return text
        .replace(/\\/g, '\\\\')    // Backslash
        .replace(/'/g, "\\'")      // Single quote
        .replace(/:/g, '\\:')      // Colon
        .replace(/\[/g, '\\[')     // Left bracket
        .replace(/\]/g, '\\]')     // Right bracket
        .replace(/,/g, '\\,');     // Comma
}
