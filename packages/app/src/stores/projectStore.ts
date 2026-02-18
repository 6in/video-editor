import { create } from 'zustand'
import type { Project, AppScreen } from '@/types'

interface ProjectState {
  projects: Project[]
  currentProject: Project | null
  screen: AppScreen
  isLoading: boolean

  // Actions
  setScreen: (screen: AppScreen) => void
  loadProjects: () => Promise<void>
  createProject: (name: string) => Promise<Project>
  selectProject: (projectId: string) => void
  deleteProject: (projectId: string) => Promise<void>
  updateProject: (projectId: string, updates: Partial<Project>) => void
  closeProject: () => void
}

const PROJECTS_KEY = 'movie-editor-projects'

function saveProjects(projects: Project[]) {
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects))
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  currentProject: null,
  screen: 'project-list',
  isLoading: false,

  setScreen: (screen) => set({ screen }),

  loadProjects: async () => {
    set({ isLoading: true })
    try {
      const stored = localStorage.getItem(PROJECTS_KEY)
      const projects: Project[] = stored ? JSON.parse(stored) : []
      set({ projects, isLoading: false })
    } catch {
      set({ projects: [], isLoading: false })
    }
  },

  createProject: async (name) => {
    const project: Project = {
      id: crypto.randomUUID(),
      name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      mediaFiles: [],
    }

    const newProjects = [...get().projects, project]
    set({ projects: newProjects })
    saveProjects(newProjects)
    
    return project
  },

  selectProject: (projectId) => {
    const project = get().projects.find((p) => p.id === projectId)
    if (project) {
      set({ currentProject: project, screen: 'editor' })
    }
  },

  deleteProject: async (projectId) => {
    const { deleteProjectDir } = await import('@/lib/opfs')
    
    const newProjects = get().projects.filter((p) => p.id !== projectId)
    set({ 
      projects: newProjects,
      currentProject: get().currentProject?.id === projectId ? null : get().currentProject,
    })
    saveProjects(newProjects)
    
    try {
      await deleteProjectDir(projectId)
    } catch (error) {
      console.error('Failed to delete project directory:', error)
    }
  },

  updateProject: (projectId, updates) => {
    const newProjects = get().projects.map((p) =>
      p.id === projectId ? { ...p, ...updates, updatedAt: Date.now() } : p
    )
    
    set({
      projects: newProjects,
      currentProject:
        get().currentProject?.id === projectId
          ? { ...get().currentProject!, ...updates, updatedAt: Date.now() }
          : get().currentProject,
    })
    saveProjects(newProjects)
  },

  closeProject: () => {
    set({ currentProject: null, screen: 'project-list' })
  },
}))
