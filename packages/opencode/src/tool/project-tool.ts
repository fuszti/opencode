import { z } from "zod"
import path from "path"
import { Tool } from "./tool"
import { ProjectApp } from "../app/project"
import { Filesystem } from "../util/filesystem"
import { NamedError } from "../util/error"
import type { Project } from "../project/project"

export namespace ProjectTool {
  // Validate that a file path is within the project workspace
  export function validateWorkspacePath(projectWorkspace: string, filePath: string): string {
    let absolutePath = filePath
    if (!path.isAbsolute(filePath)) {
      absolutePath = path.join(projectWorkspace, filePath)
    }
    
    const normalizedWorkspace = path.resolve(projectWorkspace)
    const normalizedPath = path.resolve(absolutePath)
    
    if (!normalizedPath.startsWith(normalizedWorkspace)) {
      throw new NamedError.BadRequest({
        message: `File ${filePath} is outside the project workspace`,
      })
    }
    
    return normalizedPath
  }

  // Get project-aware tool execution context
  export function createContext(session: { project?: { workspacePath: string } }) {
    if (!session.project) {
      throw new NamedError.BadRequest({
        message: "Session is not associated with a project",
      })
    }

    return {
      validatePath: (filePath: string) => validateWorkspacePath(session.project!.workspacePath, filePath),
      workspacePath: session.project.workspacePath,
      isProjectSession: true,
    }
  }

  // Override tool execution to use project workspace context
  export function wrapTool<T extends Record<string, any>>(
    tool: ReturnType<typeof Tool.define<T>>,
    session: { project?: { workspacePath: string } }
  ) {
    if (!session.project) {
      return tool // Return original tool if not a project session
    }

    return {
      ...tool,
      async execute(params: T, ctx: any) {
        // Set up project workspace context
        const projectCtx = createContext(session)
        
        // Modify context to include project workspace validation
        const enhancedCtx = {
          ...ctx,
          projectWorkspace: projectCtx.workspacePath,
          validateProjectPath: projectCtx.validatePath,
          isProjectSession: true,
        }

        return tool.execute(params, enhancedCtx)
      }
    }
  }
}