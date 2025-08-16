# OpenCode Web Application

A React-based web interface for OpenCode, providing project management, file editing, and AI coding assistance through a browser.

## Features

### Core Functionality
- **Project Management**: Create, edit, and delete coding projects
- **File Explorer**: Browse project files with tree view navigation
- **Code Editor**: Monaco-based editor with syntax highlighting and language support
- **AI Chat Interface**: Real-time conversation with OpenCode AI assistant
- **Session Management**: Project-scoped AI sessions with tool execution visualization

### Architecture
- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS with custom design system
- **State Management**: TanStack Query for server state
- **Code Editor**: Monaco Editor (VS Code engine)
- **Real-time Updates**: Server-Sent Events (SSE) for live tool execution

## Backend Integration

The web app integrates with the existing OpenCode server through REST APIs:

### Project APIs
- `POST /projects` - Create new project
- `GET /projects` - List user projects  
- `GET /projects/:id` - Get project details
- `PATCH /projects/:id` - Update project
- `DELETE /projects/:id` - Delete project

### File Management APIs
- `GET /projects/:id/files` - List project files
- `GET /projects/:id/files/content` - Read file content
- `POST /projects/:id/files` - Create new file
- `PUT /projects/:id/files` - Update file content
- `DELETE /projects/:id/files` - Delete file
- `POST /projects/:id/directories` - Create directory

### Session APIs
- `POST /projects/:id/sessions` - Create AI session for project
- All existing session endpoints work with project-scoped sessions

## Security Features

### Workspace Isolation
- Each project gets isolated directory: `/workspaces/{userId}/{projectId}/`
- All file operations are sandboxed to project workspace
- Path traversal protection prevents access outside project boundaries
- Tool execution respects workspace boundaries

### Authentication
- Simple header-based auth for demo (production would use JWT/OAuth)
- User-based project access control
- Session validation for all operations

## Development

### Prerequisites
- Node.js 18+
- Bun (for backend)
- OpenCode server running on port 3001

### Setup
```bash
cd webapp
npm install
npm run dev
```

### Available Scripts
- `npm run dev` - Start development server (port 3000)
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run typecheck` - Type checking

### Environment
The frontend proxies API requests to `http://localhost:3001` in development.

## Component Architecture

```
src/
├── components/
│   ├── AuthProvider.tsx     # Authentication context
│   ├── LoginForm.tsx        # Login interface
│   ├── ProjectDashboard.tsx # Project management UI
│   ├── ProjectWorkspace.tsx # Main workspace layout
│   ├── FileExplorer.tsx     # File tree navigation
│   ├── CodeEditor.tsx       # Monaco editor wrapper
│   └── ChatInterface.tsx    # AI chat interface
├── services/
│   └── api.ts              # API client and utilities
└── types.ts                # TypeScript type definitions
```

## Key Features

### Project Workspace
- Split-pane layout: File Explorer | Code Editor | AI Chat
- Multi-file editing with tabs
- Real-time save functionality
- File creation/deletion/renaming

### AI Integration
- Project-scoped AI sessions
- Real-time tool execution visualization
- Streaming message responses
- Tool result formatting

### Real-time Updates
- Server-Sent Events for live updates
- Tool execution progress
- File change notifications
- Session state synchronization

## Deployment

### Frontend
```bash
npm run build
# Deploy dist/ folder to static hosting (Vercel, Netlify, etc.)
```

### Backend
The OpenCode server handles all backend logic. No additional deployment needed.

### Environment Variables
- `VITE_API_BASE_URL` - Backend API URL (production)

## Future Enhancements

- Real authentication (OAuth, JWT)
- Collaborative editing
- Git integration
- Advanced file search
- Plugin system
- Theme customization
- Mobile responsive design