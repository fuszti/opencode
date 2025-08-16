import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, FolderOpen, Calendar, MoreVertical, Edit, Trash2 } from 'lucide-react'
import { projectAPI } from '../services/api'
import { useAuth } from './AuthProvider'
import { CreateProjectDialog } from './CreateProjectDialog'
import type { Project } from '../types'

interface ProjectDashboardProps {
  userId: string
  onProjectSelect: (project: Project) => void
}

export function ProjectDashboard({ userId, onProjectSelect }: ProjectDashboardProps) {
  const { logout } = useAuth()
  const queryClient = useQueryClient()
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)

  const { data: projects = [], isLoading, error } = useQuery({
    queryKey: ['projects', userId],
    queryFn: () => projectAPI.list(userId),
  })

  const deleteMutation = useMutation({
    mutationFn: (projectId: string) => projectAPI.delete(projectId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', userId] })
    },
  })

  const handleDeleteProject = async (project: Project) => {
    if (confirm(`Are you sure you want to delete "${project.name}"? This action cannot be undone.`)) {
      try {
        await deleteMutation.mutateAsync(project.id)
      } catch (error) {
        console.error('Failed to delete project:', error)
        alert('Failed to delete project. Please try again.')
      }
    }
  }

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-destructive mb-4">Failed to load projects</p>
          <button
            onClick={() => queryClient.invalidateQueries({ queryKey: ['projects', userId] })}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="border-b border-border p-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">OpenCode Projects</h1>
          <p className="text-muted-foreground">Manage your AI coding projects</p>
        </div>
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setShowCreateDialog(true)}
            className="flex items-center space-x-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            <span>New Project</span>
          </button>
          <button
            onClick={logout}
            className="px-4 py-2 border border-border rounded-md hover:bg-muted"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Projects Grid */}
      <main className="flex-1 p-6 overflow-auto">
        {projects.length === 0 ? (
          <div className="text-center py-12">
            <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No projects yet</h3>
            <p className="text-muted-foreground mb-6">
              Create your first project to start coding with AI assistance
            </p>
            <button
              onClick={() => setShowCreateDialog(true)}
              className="flex items-center space-x-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 mx-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Create Project</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {projects.map((project) => (
              <div
                key={project.id}
                className="group border border-border rounded-lg p-6 hover:border-primary/50 transition-colors cursor-pointer relative"
                onClick={() => onProjectSelect(project)}
              >
                <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedProject(project)
                    }}
                    className="p-1 hover:bg-muted rounded"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>

                <div className="mb-4">
                  <FolderOpen className="h-8 w-8 text-primary mb-2" />
                  <h3 className="font-semibold text-foreground truncate">{project.name}</h3>
                  {project.description && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {project.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3 mr-1" />
                  <span>Updated {formatDate(project.updatedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create Project Dialog */}
      {showCreateDialog && (
        <CreateProjectDialog
          userId={userId}
          onClose={() => setShowCreateDialog(false)}
          onSuccess={() => {
            setShowCreateDialog(false)
            queryClient.invalidateQueries({ queryKey: ['projects', userId] })
          }}
        />
      )}

      {/* Project Actions Menu */}
      {selectedProject && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="bg-card border border-border rounded-lg p-6 min-w-[300px]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-semibold mb-4">Project Actions</h3>
            <div className="space-y-2">
              <button
                onClick={() => {
                  setSelectedProject(null)
                  onProjectSelect(selectedProject)
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 text-left hover:bg-muted rounded"
              >
                <FolderOpen className="h-4 w-4" />
                <span>Open Project</span>
              </button>
              <button
                onClick={() => {
                  // TODO: Implement edit functionality
                  setSelectedProject(null)
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 text-left hover:bg-muted rounded"
              >
                <Edit className="h-4 w-4" />
                <span>Edit Details</span>
              </button>
              <button
                onClick={() => {
                  handleDeleteProject(selectedProject)
                  setSelectedProject(null)
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 text-left hover:bg-destructive/10 text-destructive rounded"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete Project</span>
              </button>
            </div>
            <div className="mt-4 pt-4 border-t border-border">
              <button
                onClick={() => setSelectedProject(null)}
                className="w-full px-3 py-2 text-center bg-muted hover:bg-muted/80 rounded"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}