import React, { useState } from 'react'
import { ProjectDashboard } from './components/ProjectDashboard'
import { ProjectWorkspace } from './components/ProjectWorkspace'
import { AuthProvider, useAuth } from './components/AuthProvider'
import { LoginForm } from './components/LoginForm'
import type { Project } from './types'

function AppContent() {
  const { user, isAuthenticated } = useAuth()
  const [currentProject, setCurrentProject] = useState<Project | null>(null)

  if (!isAuthenticated) {
    return <LoginForm />
  }

  if (!currentProject) {
    return (
      <ProjectDashboard
        userId={user!.id}
        onProjectSelect={setCurrentProject}
      />
    )
  }

  return (
    <ProjectWorkspace
      project={currentProject}
      onBackToProjects={() => setCurrentProject(null)}
    />
  )
}

export function App() {
  return (
    <AuthProvider>
      <div className="h-screen bg-background text-foreground">
        <AppContent />
      </div>
    </AuthProvider>
  )
}