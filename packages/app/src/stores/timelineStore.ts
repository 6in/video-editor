import { create } from 'zustand'
import type { Timeline, Track, Clip } from '@/types'

interface TimelineState {
  timeline: Timeline
  currentTime: number
  selectedClipId: string | null
  isPlaying: boolean
  zoom: number

  // Actions
  setCurrentTime: (time: number) => void
  setIsPlaying: (playing: boolean) => void
  setZoom: (zoom: number) => void
  selectClip: (clipId: string | null) => void

  addTrack: (track: Omit<Track, 'id'>) => void
  removeTrack: (trackId: string) => void

  addClip: (trackId: string, clip: Omit<Clip, 'id'>) => void
  updateClip: (clipId: string, updates: Partial<Clip>) => void
  removeClip: (clipId: string) => void

  resetTimeline: () => void

  getClip: (clipId: string) => Clip | undefined
  getTrack: (trackId: string) => Track | undefined
  getTracks: () => Track[]
}

export const useTimelineStore = create<TimelineState>((set, get) => ({
  timeline: {
    totalDuration: 0,
    tracks: [],
    fps: 30,
  },
  currentTime: 0,
  selectedClipId: null,
  isPlaying: false,
  zoom: 50,

  setCurrentTime: (time) => set({ currentTime: time }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setZoom: (zoom) => set({ zoom: Math.max(10, Math.min(200, zoom)) }),
  selectClip: (clipId) => set({ selectedClipId: clipId }),

  addTrack: (track) => {
    const id = crypto.randomUUID()
    set((state) => ({
      timeline: {
        ...state.timeline,
        tracks: [...state.timeline.tracks, { ...track, id }],
      },
    }))
  },

  removeTrack: (trackId) => {
    set((state) => ({
      timeline: {
        ...state.timeline,
        tracks: state.timeline.tracks.filter((t) => t.id !== trackId),
      },
    }))
  },

  addClip: (trackId, clip) => {
    const id = crypto.randomUUID()
    set((state) => ({
      timeline: {
        ...state.timeline,
        tracks: state.timeline.tracks.map((track) =>
          track.id === trackId
            ? { ...track, clips: [...track.clips, { ...clip, id, trackId }] }
            : track
        ),
      },
    }))
  },

  updateClip: (clipId, updates) => {
    set((state) => ({
      timeline: {
        ...state.timeline,
        tracks: state.timeline.tracks.map((track) => ({
          ...track,
          clips: track.clips.map((clip) =>
            clip.id === clipId ? { ...clip, ...updates } : clip
          ),
        })),
      },
    }))
  },

  removeClip: (clipId) => {
    set((state) => ({
      timeline: {
        ...state.timeline,
        tracks: state.timeline.tracks.map((track) => ({
          ...track,
          clips: track.clips.filter((clip) => clip.id !== clipId),
        })),
      },
    }))
  },

  resetTimeline: () => set({
    timeline: {
      totalDuration: 0,
      tracks: [],
      fps: 30,
    },
    currentTime: 0,
    selectedClipId: null,
    isPlaying: false,
  }),

  getClip: (clipId) => {
    const state = get()
    for (const track of state.timeline.tracks) {
      const clip = track.clips.find((c) => c.id === clipId)
      if (clip) return clip
    }
    return undefined
  },

  getTrack: (trackId) => {
    return get().timeline.tracks.find((t) => t.id === trackId)
  },

  getTracks: () => get().timeline.tracks,
}))
