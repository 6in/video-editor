import { create } from 'zustand'
import type { AppScreen } from '@/types'

interface UIState {
  screen: AppScreen
  currentProjectId: string | null
  sidebarOpen: boolean

  setScreen: (screen: AppScreen) => void
  setCurrentProjectId: (id: string | null) => void
  setSidebarOpen: (open: boolean) => void
}

export const useUIStore = create<UIState>((set) => ({
  screen: 'project-list',
  currentProjectId: null,
  sidebarOpen: true,

  setScreen: (screen) => set({ screen }),
  setCurrentProjectId: (id) => set({ currentProjectId: id }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}))
