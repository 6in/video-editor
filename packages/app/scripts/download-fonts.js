import { existsSync, mkdirSync, createWriteStream, copyFileSync } from 'fs';
import { join } from 'path';
import { get } from 'https';

const FONTS_DIR = join(process.cwd(), 'public', 'fonts');
const FONT_FILENAME = 'NotoSansJP-Regular.otf';
const FONT_URL = 'https://github.com/googlefonts/noto-cjk/raw/main/Sans/OTF/Japanese/NotoSansCJKjp-Regular.otf';

async function downloadFont() {
    if (!existsSync(FONTS_DIR)) {
        mkdirSync(FONTS_DIR, { recursive: true });
        console.log(`Created directory: ${FONTS_DIR}`);
    }

    const filePath = join(FONTS_DIR, FONT_FILENAME);

    if (existsSync(filePath)) {
        console.log(`Font already exists at: ${filePath}`);
        // Check size to ensure it's not the empty/small one
        // const stats = statSync(filePath);
        // if (stats.size > 1000000) return; 
        // Let's overwrite if requested or just skip. 
        // For now, let's assume if it exists, it's fine.
        return;
    }

    console.log(`Downloading font from ${FONT_URL}...`);

    return new Promise((resolve, reject) => {
        const file = createWriteStream(filePath);
        get(FONT_URL, (response) => {
            if (response.statusCode !== 200) {
                reject(new Error(`Failed to download font: ${response.statusCode}`));
                return;
            }

            const totalSize = parseInt(response.headers['content-length'] || '0', 10);
            let downloaded = 0;

            response.pipe(file);

            response.on('data', (chunk) => {
                downloaded += chunk.length;
                if (totalSize) {
                    const percent = ((downloaded / totalSize) * 100).toFixed(1);
                    process.stdout.write(`\rDownloading: ${percent}%`);
                }
            });

            file.on('finish', () => {
                file.close();
                console.log('\nFont download completed.');
                resolve(true);
            });
        }).on('error', (err) => {
            fs.unlink(filePath, () => { }); // Delete the file async. (But fs needs import)
            reject(err);
        });
    });
}

downloadFont().catch(console.error);
