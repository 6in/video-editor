/**
 * OPFS (Origin Private File System) wrapper
 * Handles all file operations for video storage
 */

let rootHandle: FileSystemDirectoryHandle | null = null;

export async function initStorage(): Promise<void> {
    rootHandle = await navigator.storage.getDirectory();

    // Ensure projects directory exists
    await rootHandle.getDirectoryHandle('projects', { create: true });
}

async function getProjectDir(projectId: string): Promise<FileSystemDirectoryHandle> {
    if (!rootHandle) throw new Error('Storage not initialized');

    const projectsDir = await rootHandle.getDirectoryHandle('projects');
    return await projectsDir.getDirectoryHandle(projectId, { create: true });
}

export async function saveFile(
    projectId: string,
    fileName: string,
    data: Blob,
): Promise<void> {
    const projectDir = await getProjectDir(projectId);
    const fileHandle = await projectDir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(data);
    await writable.close();
}

export async function readFile(
    projectId: string,
    fileName: string,
): Promise<Blob> {
    const projectDir = await getProjectDir(projectId);
    const fileHandle = await projectDir.getFileHandle(fileName);
    return await fileHandle.getFile();
}

export async function deleteFile(
    projectId: string,
    fileName: string,
): Promise<void> {
    const projectDir = await getProjectDir(projectId);
    await projectDir.removeEntry(fileName);
}

export async function listFiles(projectId: string): Promise<string[]> {
    const projectDir = await getProjectDir(projectId);
    const files: string[] = [];

    // @ts-ignore - values() exists but TypeScript types may be outdated
    for await (const entry of projectDir.values()) {
        if (entry.kind === 'file') {
            files.push(entry.name);
        }
    }

    return files;
}

export async function fileExists(
    projectId: string,
    fileName: string,
): Promise<boolean> {
    try {
        const projectDir = await getProjectDir(projectId);
        await projectDir.getFileHandle(fileName);
        return true;
    } catch {
        return false;
    }
}

export async function deleteProject(projectId: string): Promise<void> {
    if (!rootHandle) throw new Error('Storage not initialized');

    const projectsDir = await rootHandle.getDirectoryHandle('projects');
    await projectsDir.removeEntry(projectId, { recursive: true });
}

export async function getStorageEstimate(): Promise<{
    usage: number;
    quota: number;
    percentage: number;
}> {
    const estimate = await navigator.storage.estimate();
    const usage = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const percentage = quota > 0 ? (usage / quota) * 100 : 0;

    return { usage, quota, percentage };
}
