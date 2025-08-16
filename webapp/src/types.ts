// Core types based on the backend API schemas

export interface Project {
  id: string
  name: string
  userId: string
  workspacePath: string
  createdAt: number
  updatedAt: number
  description?: string
}

export interface FileNode {
  name: string
  path: string
  type: 'file' | 'directory'
  size?: number
  modifiedAt: number
  children?: FileNode[]
}

export interface Session {
  id: string
  parentID?: string
  title: string
  version: string
  time: {
    created: number
    updated: number
  }
  project?: {
    id: string
    userId: string
    workspacePath: string
  }
  share?: {
    url: string
  }
}

export interface Message {
  info: MessageInfo
  parts: MessagePart[]
}

export interface MessageInfo {
  id: string
  sessionID: string
  type: 'user' | 'assistant'
  time: {
    created: number
    updated: number
  }
}

export interface MessagePart {
  id: string
  messageID: string
  sessionID: string
  type: 'text' | 'tool_call' | 'tool_result' | 'error'
  content: any
  time: {
    created: number
    updated: number
  }
}

export interface User {
  id: string
  name: string
  email?: string
}

export interface Provider {
  id: string
  name: string
  models: Model[]
}

export interface Model {
  id: string
  name: string
  provider: string
}