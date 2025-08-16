import "zod-openapi/extend"
import { z } from "zod"
import path from "path"
import { existsSync } from "fs"
import { mkdir, readdir, stat, rm } from "fs/promises"
import { Log } from "../util/log"
import { Identifier } from "../id/id"
import { Global } from "../global"
import { NamedError } from "../util/error"

export namespace Project {
  const log = Log.create({ service: "project" })

  export const Info = z
    .object({
      id: z.string(),
      name: z.string(),
      userId: z.string(),
      workspacePath: z.string(),
      createdAt: z.number(),
      updatedAt: z.number(),
      description: z.string().optional(),
    })
    .openapi({
      ref: "Project",
    })
  export type Info = z.infer<typeof Info>

  export const CreateInput = z.object({
    name: z.string().min(1).max(100),
    userId: z.string(),
    description: z.string().optional(),
  })
  export type CreateInput = z.infer<typeof CreateInput>

  export const UpdateInput = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().optional(),
  })
  export type UpdateInput = z.infer<typeof UpdateInput>

  // Get the base workspace directory for all projects
  function getWorkspaceRoot(): string {
    return path.join(Global.Path.data, "workspaces")
  }

  // Get workspace path for a specific user/project
  function getWorkspacePath(userId: string, projectId: string): string {
    return path.join(getWorkspaceRoot(), userId, projectId)
  }

  // Get project metadata file path
  function getProjectMetaPath(userId: string, projectId: string): string {
    return path.join(getWorkspacePath(userId, projectId), ".opencode", "project.json")
  }

  // Validate project name (no special characters that could cause path issues)
  function validateProjectName(name: string): boolean {
    const validNameRegex = /^[a-zA-Z0-9_\-\s]+$/
    return validNameRegex.test(name) && name.trim().length > 0
  }

  export async function create(input: CreateInput): Promise<Info> {
    if (!validateProjectName(input.name)) {
      throw new NamedError.BadRequest({
        message: "Project name contains invalid characters",
      })
    }

    const projectId = Identifier.generate()
    const workspacePath = getWorkspacePath(input.userId, projectId)
    const now = Date.now()

    const project: Info = {
      id: projectId,
      name: input.name.trim(),
      userId: input.userId,
      workspacePath,
      createdAt: now,
      updatedAt: now,
      description: input.description,
    }

    try {
      // Create workspace directory structure
      await mkdir(path.join(workspacePath, ".opencode"), { recursive: true })
      
      // Write project metadata
      const metaPath = getProjectMetaPath(input.userId, projectId)
      await Bun.write(metaPath, JSON.stringify(project, null, 2))

      log.info("project created", {
        projectId,
        name: input.name,
        userId: input.userId,
        workspacePath,
      })

      return project
    } catch (error) {
      log.error("failed to create project", { error, input })
      throw new NamedError.Unknown({
        message: "Failed to create project workspace",
      })
    }
  }

  export async function get(userId: string, projectId: string): Promise<Info> {
    const metaPath = getProjectMetaPath(userId, projectId)
    
    if (!existsSync(metaPath)) {
      throw new NamedError.NotFound({
        message: "Project not found",
      })
    }

    try {
      const content = await Bun.file(metaPath).json() as Info
      return content
    } catch (error) {
      log.error("failed to read project metadata", { error, userId, projectId })
      throw new NamedError.Unknown({
        message: "Failed to read project metadata",
      })
    }
  }

  export async function list(userId: string): Promise<Info[]> {
    const userWorkspaceDir = path.join(getWorkspaceRoot(), userId)
    
    if (!existsSync(userWorkspaceDir)) {
      return []
    }

    try {
      const projectDirs = await readdir(userWorkspaceDir)
      const projects: Info[] = []

      for (const projectId of projectDirs) {
        try {
          const projectInfo = await get(userId, projectId)
          projects.push(projectInfo)
        } catch (error) {
          // Skip invalid projects
          log.warn("skipping invalid project", { userId, projectId, error })
        }
      }

      // Sort by most recently updated
      projects.sort((a, b) => b.updatedAt - a.updatedAt)
      return projects
    } catch (error) {
      log.error("failed to list projects", { error, userId })
      throw new NamedError.Unknown({
        message: "Failed to list projects",
      })
    }
  }

  export async function update(userId: string, projectId: string, input: UpdateInput): Promise<Info> {
    const project = await get(userId, projectId)
    
    if (input.name && !validateProjectName(input.name)) {
      throw new NamedError.BadRequest({
        message: "Project name contains invalid characters",
      })
    }

    const updated: Info = {
      ...project,
      ...(input.name && { name: input.name.trim() }),
      ...(input.description !== undefined && { description: input.description }),
      updatedAt: Date.now(),
    }

    try {
      const metaPath = getProjectMetaPath(userId, projectId)
      await Bun.write(metaPath, JSON.stringify(updated, null, 2))

      log.info("project updated", {
        projectId,
        userId,
        changes: input,
      })

      return updated
    } catch (error) {
      log.error("failed to update project", { error, userId, projectId, input })
      throw new NamedError.Unknown({
        message: "Failed to update project",
      })
    }
  }

  export async function remove(userId: string, projectId: string): Promise<void> {
    const project = await get(userId, projectId) // Validates existence
    
    try {
      // Remove entire workspace directory
      await rm(project.workspacePath, { recursive: true, force: true })

      log.info("project deleted", {
        projectId,
        userId,
        workspacePath: project.workspacePath,
      })
    } catch (error) {
      log.error("failed to delete project", { error, userId, projectId })
      throw new NamedError.Unknown({
        message: "Failed to delete project",
      })
    }
  }

  // Validate that a path is within the project workspace (prevent path traversal)
  export function validatePath(projectWorkspace: string, targetPath: string): string {
    const normalizedWorkspace = path.resolve(projectWorkspace)
    const normalizedTarget = path.resolve(projectWorkspace, targetPath)
    
    if (!normalizedTarget.startsWith(normalizedWorkspace)) {
      throw new NamedError.BadRequest({
        message: "Path outside project workspace not allowed",
      })
    }
    
    return normalizedTarget
  }

  // Get the relative path within the project workspace
  export function getRelativePath(projectWorkspace: string, absolutePath: string): string {
    return path.relative(projectWorkspace, absolutePath)
  }

  // Check if project exists and user has access
  export async function validateAccess(userId: string, projectId: string): Promise<Info> {
    const project = await get(userId, projectId)
    
    if (project.userId !== userId) {
      throw new NamedError.Forbidden({
        message: "Access denied to project",
      })
    }
    
    return project
  }
}