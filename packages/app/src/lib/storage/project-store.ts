import type { Project, EditData, MediaFileInfo } from '@/types'
import { generateId } from '@/lib/utils'
import * as opfs from '@/lib/opfs'

const PROJECTS_KEY = 'movie-editor-projects'
const EDIT_DATA_FILE = 'edit-data.json'

let projectsCache: Project[] | null = null

export async function initProjectStore(): Promise<void> {
  await opfs.initStorage()
  loadProjectsList()
}

function loadProjectsList(): Project[] {
  const stored = localStorage.getItem(PROJECTS_KEY)
  projectsCache = stored ? JSON.parse(stored) : []
  return projectsCache!
}

function saveProjectsList(projects: Project[]): void {
  projectsCache = projects
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects))
}

export function listProjects(): Project[] {
  return projectsCache || loadProjectsList()
}

export function getProject(id: string): Project | null {
  const projects = listProjects()
  return projects.find((p) => p.id === id) || null
}

export async function createProject(name: string): Promise<Project> {
  const project: Project = {
    id: generateId(),
    name,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    mediaFiles: [],
  }

  const projects = listProjects()
  projects.push(project)
  saveProjectsList(projects)

  const editData: EditData = {
    projectId: project.id,
    timeline: {
      totalDuration: 0,
      tracks: [],
      fps: 30,
    },
  }

  await saveEditData(project.id, editData)

  return project
}

export async function updateProject(id: string, updates: Partial<Project>): Promise<void> {
  const projects = listProjects()
  const index = projects.findIndex((p) => p.id === id)

  if (index === -1) throw new Error('Project not found')

  projects[index] = {
    ...projects[index],
    ...updates,
    updatedAt: Date.now(),
  }

  saveProjectsList(projects)
}

export async function deleteProjectById(id: string): Promise<void> {
  const projects = listProjects()
  const filtered = projects.filter((p) => p.id !== id)
  saveProjectsList(filtered)

  await opfs.deleteProject(id)
}

export async function saveEditData(projectId: string, editData: EditData): Promise<void> {
  const json = JSON.stringify(editData, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  await opfs.saveFile(projectId, EDIT_DATA_FILE, blob)
}

export async function loadEditData(projectId: string): Promise<EditData> {
  try {
    const blob = await opfs.readFile(projectId, EDIT_DATA_FILE)
    const text = await blob.text()
    return JSON.parse(text) as EditData
  } catch {
    return {
      projectId,
      timeline: {
        totalDuration: 0,
        tracks: [],
        fps: 30,
      },
    }
  }
}

export async function addMediaFile(
  projectId: string,
  file: File
): Promise<MediaFileInfo> {
  const mediaId = generateId()
  const fileName = `media-${mediaId}.${file.name.split('.').pop()}`

  await opfs.saveFile(projectId, fileName, file)

  const metadata = await getVideoMetadata(file)

  const mediaInfo: MediaFileInfo = {
    id: mediaId,
    name: file.name,
    type: file.type.startsWith('video') ? 'video' : 'audio',
    durationSec: metadata.duration,
    width: metadata.width,
    height: metadata.height,
    sizeBytes: file.size,
  }

  const project = getProject(projectId)
  if (project) {
    project.mediaFiles.push(mediaInfo)
    await updateProject(projectId, { mediaFiles: project.mediaFiles })
  }

  return mediaInfo
}

async function getVideoMetadata(file: File): Promise<{
  duration: number
  width?: number
  height?: number
}> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.preload = 'metadata'

    video.onloadedmetadata = () => {
      URL.revokeObjectURL(video.src)
      resolve({
        duration: video.duration,
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
      })
    }

    video.onerror = () => {
      URL.revokeObjectURL(video.src)
      reject(new Error('Failed to load video metadata'))
    }

    video.src = URL.createObjectURL(file)
  })
}

export async function getMediaFileBlob(projectId: string, mediaId: string): Promise<Blob> {
  const project = getProject(projectId)
  if (!project) throw new Error('Project not found')

  const media = project.mediaFiles.find((m) => m.id === mediaId)
  if (!media) throw new Error('Media file not found')

  const fileName = `media-${mediaId}.${media.name.split('.').pop()}`
  return await opfs.readFile(projectId, fileName)
}
