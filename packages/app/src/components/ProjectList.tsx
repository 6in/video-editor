import { useState, useEffect } from 'react'
import { Plus, Trash2, Loader2, X } from 'lucide-react'
import { useProjectStore } from '@/stores/projectStore'
import { initStorage } from '@/lib/opfs'
import { Dialog } from './Dialog'
import { useDialog } from '@/hooks/useDialog'

export function ProjectList() {
  const { projects, isLoading, loadProjects, createProject, selectProject, deleteProject } = useProjectStore()
  const [newProjectName, setNewProjectName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const { showConfirm, dialogProps } = useDialog()

  useEffect(() => {
    initStorage()
    loadProjects()
  }, [loadProjects])

  const handleCreate = async () => {
    if (!newProjectName.trim()) return
    
    setIsCreating(true)
    try {
      const project = await createProject(newProjectName.trim())
      setNewProjectName('')
      setShowCreateForm(false)
      selectProject(project.id)
    } finally {
      setIsCreating(false)
    }
  }

  const handleDelete = async (projectId: string) => {
    const confirmed = await showConfirm(
      'プロジェクト削除',
      'このプロジェクトを削除しますか？\n関連するメディアファイルもすべて削除されます。',
      '削除',
    )
    if (!confirmed) return
    
    setDeletingId(projectId)
    try {
      await deleteProject(projectId)
    } finally {
      setDeletingId(null)
    }
  }

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const cancelCreate = () => {
    setShowCreateForm(false)
    setNewProjectName('')
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-900 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-white">Movie Editor</h1>
          {!showCreateForm && (
            <button
              onClick={() => setShowCreateForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" />
              新規プロジェクト
            </button>
          )}
        </div>

        {/* Create form */}
        {showCreateForm && (
          <div className="bg-gray-800 rounded-lg p-4 mb-6">
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') cancelCreate()
                }}
                placeholder="プロジェクト名"
                className="flex-1 px-4 py-2 bg-gray-700 text-white rounded-lg border border-gray-600 focus:outline-none focus:border-blue-500"
                autoFocus
              />
              <button
                onClick={handleCreate}
                disabled={isCreating || !newProjectName.trim()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                作成
              </button>
              <button
                onClick={cancelCreate}
                className="p-2 text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Project list */}
        {projects.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-lg">プロジェクトがありません</p>
            <p className="text-sm mt-1">「新規プロジェクト」から始めてください</p>
          </div>
        ) : (
          <div className="space-y-3">
            {projects.map((project) => (
              <div
                key={project.id}
                className="bg-gray-800 rounded-lg p-4 flex items-center hover:bg-gray-750 transition-colors"
              >
                <button
                  onClick={() => selectProject(project.id)}
                  className="text-lg font-medium text-white hover:text-blue-400"
                >
                  {project.name}
                </button>
                <div className="flex-1" />
                <span className="text-sm text-gray-400 ml-4">
                  {formatDate(project.updatedAt)}
                </span>
                <button
                  onClick={() => handleDelete(project.id)}
                  disabled={deletingId === project.id}
                  className="ml-4 p-2 text-gray-400 hover:text-red-500 transition-colors"
                >
                  {deletingId === project.id ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Trash2 className="w-5 h-5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <Dialog {...dialogProps} />
    </div>
  )
}
