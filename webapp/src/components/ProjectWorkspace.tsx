import React, { useState, useEffect } from 'react'
import { ArrowLeft, Play, Square } from 'lucide-react'
import { FileExplorer } from './FileExplorer'
import { CodeEditor } from './CodeEditor'
import { ChatInterface } from './ChatInterface'
import { useAuth } from './AuthProvider'
import { createEventStream } from '../services/api'
import type { Project } from '../types'

interface ProjectWorkspaceProps {
  project: Project
  onBackToProjects: () => void
}

export function ProjectWorkspace({ project, onBackToProjects }: ProjectWorkspaceProps) {
  const { user } = useAuth()
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null)
  const [openFiles, setOpenFiles] = useState<Array<{ path: string; name: string; content: string; modified: boolean }>>([])
  const [activeFileIndex, setActiveFileIndex] = useState<number | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [isSessionActive, setIsSessionActive] = useState(false)

  // Set up SSE for real-time updates
  useEffect(() => {
    let cleanup: (() => void) | undefined

    if (sessionId) {
      cleanup = createEventStream((event) => {
        // Handle real-time events from the server
        console.log('SSE Event:', event)
        
        switch (event.type) {
          case 'session.updated':
            // Handle session updates
            break
          case 'message.part':
            // Handle message parts for streaming
            break
          case 'tool.execute.before':
            // Show tool execution starting
            break
          case 'tool.execute.after':
            // Show tool execution results
            break
        }
      })
    }

    return () => {
      cleanup?.()
    }
  }, [sessionId])

  const handleFileSelect = async (filePath: string) => {
    setSelectedFilePath(filePath)
    
    // Check if file is already open
    const existingIndex = openFiles.findIndex(f => f.path === filePath)
    if (existingIndex !== -1) {
      setActiveFileIndex(existingIndex)
      return
    }

    // Load file content and add to open files
    try {
      // TODO: Load file content from API
      const fileName = filePath.split('/').pop() || filePath
      const newFile = {
        path: filePath,
        name: fileName,
        content: '// Loading file content...',
        modified: false,
      }
      
      setOpenFiles(prev => [...prev, newFile])
      setActiveFileIndex(openFiles.length)
    } catch (error) {
      console.error('Failed to load file:', error)
    }
  }

  const handleFileContentChange = (index: number, content: string) => {
    setOpenFiles(prev => prev.map((file, i) => 
      i === index 
        ? { ...file, content, modified: true }
        : file
    ))
  }

  const handleCloseFile = (index: number) => {
    setOpenFiles(prev => prev.filter((_, i) => i !== index))
    
    if (activeFileIndex === index) {
      setActiveFileIndex(openFiles.length > 1 ? Math.max(0, index - 1) : null)
    } else if (activeFileIndex !== null && activeFileIndex > index) {
      setActiveFileIndex(activeFileIndex - 1)
    }
  }

  const handleSaveFile = async (index: number) => {
    const file = openFiles[index]
    if (!file.modified) return

    try {
      // TODO: Save file content via API
      console.log('Saving file:', file.path, file.content)
      
      setOpenFiles(prev => prev.map((f, i) => 
        i === index ? { ...f, modified: false } : f
      ))
    } catch (error) {
      console.error('Failed to save file:', error)
    }
  }

  const activeFile = activeFileIndex !== null ? openFiles[activeFileIndex] : null

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="border-b border-border p-4 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={onBackToProjects}
            className="flex items-center space-x-2 px-3 py-1.5 text-muted-foreground hover:text-foreground rounded-md hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Projects</span>
          </button>
          <div className="h-4 w-px bg-border" />
          <div>
            <h1 className="font-semibold text-foreground">{project.name}</h1>
            {project.description && (
              <p className="text-sm text-muted-foreground">{project.description}</p>
            )}
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {sessionId ? (
            <button
              onClick={() => {
                setIsSessionActive(!isSessionActive)
                // TODO: Start/stop session
              }}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-md ${
                isSessionActive 
                  ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }`}
            >
              {isSessionActive ? (
                <>
                  <Square className="h-4 w-4" />
                  <span>Stop Session</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Start Session</span>
                </>
              )}
            </button>
          ) : (
            <button
              onClick={() => {
                // TODO: Create new session
                console.log('Creating new session for project:', project.id)
              }}
              className="flex items-center space-x-2 px-3 py-1.5 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
            >
              <Play className="h-4 w-4" />
              <span>Start AI Session</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* File Explorer */}
        <div className="w-64 border-r border-border bg-muted/30">
          <FileExplorer
            projectId={project.id}
            userId={user!.id}
            onFileSelect={handleFileSelect}
            selectedPath={selectedFilePath}
          />
        </div>

        {/* Editor and Chat */}
        <div className="flex-1 flex">
          {/* Code Editor */}
          <div className="flex-1 flex flex-col">
            {/* File Tabs */}
            {openFiles.length > 0 && (
              <div className="border-b border-border bg-muted/50">
                <div className="flex overflow-x-auto">
                  {openFiles.map((file, index) => (
                    <div
                      key={file.path}
                      className={`flex items-center space-x-2 px-4 py-2 border-r border-border cursor-pointer hover:bg-muted ${
                        index === activeFileIndex ? 'bg-background' : ''
                      }`}
                      onClick={() => setActiveFileIndex(index)}
                    >
                      <span className="text-sm truncate max-w-32">
                        {file.name}
                        {file.modified && <span className="text-primary ml-1">*</span>}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleCloseFile(index)
                        }}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Editor */}
            <div className="flex-1">
              {activeFile ? (
                <CodeEditor
                  file={activeFile}
                  onChange={(content) => handleFileContentChange(activeFileIndex!, content)}
                  onSave={() => handleSaveFile(activeFileIndex!)}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <p className="mb-2">No file selected</p>
                    <p className="text-sm">Choose a file from the explorer to start editing</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Chat Interface */}
          <div className="w-96 border-l border-border">
            {sessionId ? (
              <ChatInterface
                sessionId={sessionId}
                projectId={project.id}
                userId={user!.id}
                isActive={isSessionActive}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground p-6">
                <div className="text-center">
                  <Play className="h-8 w-8 mx-auto mb-4 text-muted-foreground" />
                  <p className="mb-2">No AI session active</p>
                  <p className="text-sm">Start a session to chat with AI about your code</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}