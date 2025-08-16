import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { 
  ChevronRight, 
  ChevronDown, 
  File, 
  Folder, 
  FolderOpen, 
  Plus, 
  MoreHorizontal,
  FileText,
  Edit,
  Trash2
} from 'lucide-react'
import { projectAPI } from '../services/api'
import type { FileNode } from '../types'

interface FileExplorerProps {
  projectId: string
  userId: string
  onFileSelect: (path: string) => void
  selectedPath: string | null
}

export function FileExplorer({ projectId, userId, onFileSelect, selectedPath }: FileExplorerProps) {
  const queryClient = useQueryClient()
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set(['']))
  const [contextMenu, setContextMenu] = useState<{
    path: string
    x: number
    y: number
    type: 'file' | 'directory'
  } | null>(null)

  const { data: files = [], isLoading } = useQuery({
    queryKey: ['project-files', projectId, userId],
    queryFn: () => projectAPI.listFiles(projectId, userId),
  })

  const createFileMutation = useMutation({
    mutationFn: (data: { path: string; content: string }) =>
      projectAPI.writeFile(projectId, userId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-files', projectId, userId] })
    },
  })

  const createDirMutation = useMutation({
    mutationFn: (path: string) => projectAPI.createDirectory(projectId, userId, path),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-files', projectId, userId] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (path: string) => projectAPI.deleteFile(projectId, userId, path),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-files', projectId, userId] })
    },
  })

  const toggleDirectory = (path: string) => {
    setExpandedDirs(prev => {
      const newSet = new Set(prev)
      if (newSet.has(path)) {
        newSet.delete(path)
      } else {
        newSet.add(path)
      }
      return newSet
    })
  }

  const handleContextMenu = (e: React.MouseEvent, node: FileNode) => {
    e.preventDefault()
    setContextMenu({
      path: node.path,
      x: e.clientX,
      y: e.clientY,
      type: node.type,
    })
  }

  const handleCreateFile = async (dirPath: string) => {
    const fileName = prompt('Enter file name:')
    if (!fileName) return

    const fullPath = dirPath ? `${dirPath}/${fileName}` : fileName
    try {
      await createFileMutation.mutateAsync({
        path: fullPath,
        content: '',
      })
      onFileSelect(fullPath)
    } catch (error) {
      alert('Failed to create file')
    }
  }

  const handleCreateDirectory = async (dirPath: string) => {
    const dirName = prompt('Enter directory name:')
    if (!dirName) return

    const fullPath = dirPath ? `${dirPath}/${dirName}` : dirName
    try {
      await createDirMutation.mutateAsync(fullPath)
      setExpandedDirs(prev => new Set([...prev, fullPath]))
    } catch (error) {
      alert('Failed to create directory')
    }
  }

  const handleDelete = async (path: string, type: 'file' | 'directory') => {
    const itemType = type === 'file' ? 'file' : 'directory'
    if (!confirm(`Are you sure you want to delete this ${itemType}?`)) return

    try {
      await deleteMutation.mutateAsync(path)
    } catch (error) {
      alert(`Failed to delete ${itemType}`)
    }
  }

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase()
    
    // Return specific icons based on file extension
    switch (ext) {
      case 'js':
      case 'jsx':
      case 'ts':
      case 'tsx':
        return <FileText className="h-4 w-4 text-yellow-500" />
      case 'css':
      case 'scss':
      case 'sass':
        return <FileText className="h-4 w-4 text-blue-500" />
      case 'html':
        return <FileText className="h-4 w-4 text-orange-500" />
      case 'json':
        return <FileText className="h-4 w-4 text-green-500" />
      case 'md':
        return <FileText className="h-4 w-4 text-purple-500" />
      default:
        return <File className="h-4 w-4 text-muted-foreground" />
    }
  }

  const renderFileNode = (node: FileNode, depth = 0) => {
    const isExpanded = expandedDirs.has(node.path)
    const isSelected = selectedPath === node.path

    return (
      <div key={node.path}>
        <div
          className={`flex items-center space-x-2 px-2 py-1 hover:bg-muted/50 cursor-pointer ${
            isSelected ? 'bg-primary/10 text-primary' : ''
          }`}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          onClick={() => {
            if (node.type === 'directory') {
              toggleDirectory(node.path)
            } else {
              onFileSelect(node.path)
            }
          }}
          onContextMenu={(e) => handleContextMenu(e, node)}
        >
          {node.type === 'directory' && (
            <button className="p-0.5">
              {isExpanded ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>
          )}
          
          {node.type === 'directory' ? (
            isExpanded ? (
              <FolderOpen className="h-4 w-4 text-blue-500" />
            ) : (
              <Folder className="h-4 w-4 text-blue-500" />
            )
          ) : (
            getFileIcon(node.name)
          )}
          
          <span className="text-sm truncate flex-1">{node.name}</span>
        </div>

        {node.type === 'directory' && isExpanded && node.children && (
          <div>
            {node.children.map(child => renderFileNode(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  // Close context menu when clicking outside
  React.useEffect(() => {
    const handleClick = () => setContextMenu(null)
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-6 bg-muted rounded" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-sm text-foreground">Files</h3>
          <button
            onClick={() => handleCreateFile('')}
            className="p-1 hover:bg-muted rounded"
            title="New File"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* File Tree */}
      <div className="flex-1 overflow-auto">
        {files.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground">
            <p className="text-sm">No files in project</p>
            <button
              onClick={() => handleCreateFile('')}
              className="mt-2 text-xs text-primary hover:underline"
            >
              Create your first file
            </button>
          </div>
        ) : (
          <div className="py-2">
            {files.map(file => renderFileNode(file))}
          </div>
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div
          className="fixed bg-popover border border-border rounded-md shadow-lg py-1 z-50 min-w-[150px]"
          style={{
            left: contextMenu.x,
            top: contextMenu.y,
          }}
        >
          {contextMenu.type === 'directory' && (
            <>
              <button
                onClick={() => {
                  handleCreateFile(contextMenu.path)
                  setContextMenu(null)
                }}
                className="w-full px-3 py-1.5 text-left text-sm hover:bg-muted flex items-center space-x-2"
              >
                <Plus className="h-3 w-3" />
                <span>New File</span>
              </button>
              <button
                onClick={() => {
                  handleCreateDirectory(contextMenu.path)
                  setContextMenu(null)
                }}
                className="w-full px-3 py-1.5 text-left text-sm hover:bg-muted flex items-center space-x-2"
              >
                <Folder className="h-3 w-3" />
                <span>New Folder</span>
              </button>
              <div className="border-t border-border my-1" />
            </>
          )}
          <button
            onClick={() => {
              // TODO: Implement rename
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 text-left text-sm hover:bg-muted flex items-center space-x-2"
          >
            <Edit className="h-3 w-3" />
            <span>Rename</span>
          </button>
          <button
            onClick={() => {
              handleDelete(contextMenu.path, contextMenu.type)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 text-left text-sm hover:bg-destructive/10 text-destructive flex items-center space-x-2"
          >
            <Trash2 className="h-3 w-3" />
            <span>Delete</span>
          </button>
        </div>
      )}
    </div>
  )
}