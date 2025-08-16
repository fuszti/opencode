import type { Project, FileNode, Session, Message, User } from '../types'

const API_BASE = '/api'

class APIError extends Error {
  constructor(
    message: string,
    public status: number,
    public response?: any
  ) {
    super(message)
    this.name = 'APIError'
  }
}

async function fetchAPI<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE}${endpoint}`
  
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new APIError(
      errorData.message || `HTTP ${response.status}: ${response.statusText}`,
      response.status,
      errorData
    )
  }

  return response.json()
}

export const projectAPI = {
  // Project management
  async list(userId: string): Promise<Project[]> {
    return fetchAPI(`/projects?userId=${encodeURIComponent(userId)}`)
  },

  async get(projectId: string, userId: string): Promise<Project> {
    return fetchAPI(`/projects/${projectId}?userId=${encodeURIComponent(userId)}`)
  },

  async create(data: {
    name: string
    userId: string
    description?: string
  }): Promise<Project> {
    return fetchAPI('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async update(
    projectId: string,
    userId: string,
    data: { name?: string; description?: string }
  ): Promise<Project> {
    return fetchAPI(`/projects/${projectId}?userId=${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },

  async delete(projectId: string, userId: string): Promise<void> {
    await fetchAPI(`/projects/${projectId}?userId=${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    })
  },

  // File management
  async listFiles(projectId: string, userId: string, path?: string): Promise<FileNode[]> {
    const params = new URLSearchParams({ userId })
    if (path) params.set('path', path)
    return fetchAPI(`/projects/${projectId}/files?${params}`)
  },

  async readFile(projectId: string, userId: string, path: string): Promise<{ content: string }> {
    const params = new URLSearchParams({ userId, path })
    return fetchAPI(`/projects/${projectId}/files/content?${params}`)
  },

  async writeFile(
    projectId: string,
    userId: string,
    data: { path: string; content: string }
  ): Promise<void> {
    await fetchAPI(`/projects/${projectId}/files?userId=${encodeURIComponent(userId)}`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async updateFile(
    projectId: string,
    userId: string,
    data: { path: string; content: string }
  ): Promise<void> {
    await fetchAPI(`/projects/${projectId}/files?userId=${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  async deleteFile(projectId: string, userId: string, path: string): Promise<void> {
    const params = new URLSearchParams({ userId, path })
    await fetchAPI(`/projects/${projectId}/files?${params}`, {
      method: 'DELETE',
    })
  },

  async createDirectory(
    projectId: string,
    userId: string,
    path: string
  ): Promise<void> {
    await fetchAPI(`/projects/${projectId}/directories?userId=${encodeURIComponent(userId)}`, {
      method: 'POST',
      body: JSON.stringify({ path }),
    })
  },

  // Session management
  async createSession(projectId: string, userId: string): Promise<Session> {
    return fetchAPI(`/projects/${projectId}/sessions?userId=${encodeURIComponent(userId)}`, {
      method: 'POST',
    })
  },
}

export const sessionAPI = {
  async list(): Promise<Session[]> {
    return fetchAPI('/session')
  },

  async get(sessionId: string): Promise<Session> {
    return fetchAPI(`/session/${sessionId}`)
  },

  async delete(sessionId: string): Promise<void> {
    await fetchAPI(`/session/${sessionId}`, { method: 'DELETE' })
  },

  async getMessages(sessionId: string): Promise<Message[]> {
    return fetchAPI(`/session/${sessionId}/message`)
  },

  async sendMessage(sessionId: string, data: {
    content: string
    providerID: string
    modelID: string
    agent?: string
  }): Promise<any> {
    return fetchAPI(`/session/${sessionId}/message`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async abort(sessionId: string): Promise<void> {
    await fetchAPI(`/session/${sessionId}/abort`, { method: 'POST' })
  },
}

// SSE Event Stream
export function createEventStream(onEvent: (event: any) => void) {
  const eventSource = new EventSource(`${API_BASE}/event`)
  
  eventSource.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)
      onEvent(data)
    } catch (error) {
      console.error('Failed to parse SSE event:', error)
    }
  }

  eventSource.onerror = (error) => {
    console.error('SSE connection error:', error)
  }

  return () => {
    eventSource.close()
  }
}

// Mock auth API (replace with real implementation)
export const authAPI = {
  async login(email: string, password: string): Promise<User> {
    // Mock implementation
    return {
      id: 'user-' + Date.now(),
      name: email.split('@')[0],
      email,
    }
  },

  async logout(): Promise<void> {
    // Mock implementation
  },

  async getCurrentUser(): Promise<User | null> {
    // Mock implementation - check localStorage or session
    const user = localStorage.getItem('opencode-user')
    return user ? JSON.parse(user) : null
  },
}