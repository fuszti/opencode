import "zod-openapi/extend"
import { z } from "zod"
import path from "path"
import { existsSync } from "fs"
import { readdir, readFile, writeFile, mkdir, rm, stat } from "fs/promises"
import { Log } from "../util/log"
import { NamedError } from "../util/error"
import { Project } from "./project"

export namespace ProjectFileSystem {
  const log = Log.create({ service: "project-fs" })

  export const FileNode = z
    .object({
      name: z.string(),
      path: z.string(),
      type: z.enum(["file", "directory"]),
      size: z.number().optional(),
      modifiedAt: z.number(),
      children: z.array(z.lazy(() => FileNode)).optional(),
    })
    .openapi({
      ref: "FileNode",
    })
  export type FileNode = z.infer<typeof FileNode>

  export const CreateFileInput = z.object({
    path: z.string(),
    content: z.string(),
  })
  export type CreateFileInput = z.infer<typeof CreateFileInput>

  export const UpdateFileInput = z.object({
    path: z.string(),
    content: z.string(),
  })
  export type UpdateFileInput = z.infer<typeof UpdateFileInput>

  export class ProjectFS {
    constructor(
      private userId: string,
      private projectId: string,
      private projectInfo: Project.Info
    ) {}

    // Get absolute path within project workspace, with validation
    private getAbsolutePath(relativePath: string): string {
      if (relativePath.startsWith('/')) {
        // Remove leading slash for relative path processing
        relativePath = relativePath.substring(1)
      }
      return Project.validatePath(this.projectInfo.workspacePath, relativePath)
    }

    // Get files and directories in project workspace
    async listFiles(dirPath: string = ""): Promise<FileNode[]> {
      try {
        const absoluteDirPath = this.getAbsolutePath(dirPath)
        
        if (!existsSync(absoluteDirPath)) {
          return []
        }

        const entries = await readdir(absoluteDirPath)
        const nodes: FileNode[] = []

        for (const entry of entries) {
          // Skip .opencode directory
          if (entry === '.opencode') continue

          const entryPath = path.join(absoluteDirPath, entry)
          const relativePath = Project.getRelativePath(this.projectInfo.workspacePath, entryPath)
          const stats = await stat(entryPath)

          const node: FileNode = {
            name: entry,
            path: relativePath,
            type: stats.isDirectory() ? "directory" : "file",
            size: stats.isFile() ? stats.size : undefined,
            modifiedAt: stats.mtime.getTime(),
          }

          // Recursively get children for directories (up to reasonable depth)
          if (stats.isDirectory() && this.getDepth(relativePath) < 5) {
            try {
              node.children = await this.listFiles(relativePath)
            } catch (error) {
              log.warn("failed to read directory children", { 
                error, 
                directory: relativePath,
                projectId: this.projectId 
              })
            }
          }

          nodes.push(node)
        }

        // Sort: directories first, then files, alphabetically within each group
        nodes.sort((a, b) => {
          if (a.type !== b.type) {
            return a.type === "directory" ? -1 : 1
          }
          return a.name.localeCompare(b.name)
        })

        return nodes
      } catch (error) {
        log.error("failed to list files", { 
          error, 
          dirPath,
          projectId: this.projectId,
          userId: this.userId 
        })
        throw new NamedError.Unknown({
          message: "Failed to list files",
        })
      }
    }

    // Read file content
    async readFile(filePath: string): Promise<string> {
      try {
        const absolutePath = this.getAbsolutePath(filePath)
        
        if (!existsSync(absolutePath)) {
          throw new NamedError.NotFound({
            message: "File not found",
          })
        }

        const stats = await stat(absolutePath)
        if (!stats.isFile()) {
          throw new NamedError.BadRequest({
            message: "Path is not a file",
          })
        }

        // Check file size (limit to 10MB for web interface)
        if (stats.size > 10 * 1024 * 1024) {
          throw new NamedError.BadRequest({
            message: "File too large to read",
          })
        }

        const content = await readFile(absolutePath, "utf-8")
        return content
      } catch (error) {
        if (error instanceof NamedError.Base) {
          throw error
        }
        log.error("failed to read file", { 
          error, 
          filePath,
          projectId: this.projectId,
          userId: this.userId 
        })
        throw new NamedError.Unknown({
          message: "Failed to read file",
        })
      }
    }

    // Write file content
    async writeFile(input: CreateFileInput | UpdateFileInput): Promise<void> {
      try {
        const absolutePath = this.getAbsolutePath(input.path)
        
        // Ensure directory exists
        const dirPath = path.dirname(absolutePath)
        await mkdir(dirPath, { recursive: true })

        await writeFile(absolutePath, input.content, "utf-8")

        log.info("file written", {
          filePath: input.path,
          projectId: this.projectId,
          userId: this.userId,
          size: input.content.length,
        })
      } catch (error) {
        log.error("failed to write file", { 
          error, 
          filePath: input.path,
          projectId: this.projectId,
          userId: this.userId 
        })
        throw new NamedError.Unknown({
          message: "Failed to write file",
        })
      }
    }

    // Delete file or directory
    async deleteFile(filePath: string): Promise<void> {
      try {
        const absolutePath = this.getAbsolutePath(filePath)
        
        if (!existsSync(absolutePath)) {
          throw new NamedError.NotFound({
            message: "File or directory not found",
          })
        }

        await rm(absolutePath, { recursive: true, force: true })

        log.info("file deleted", {
          filePath,
          projectId: this.projectId,
          userId: this.userId,
        })
      } catch (error) {
        if (error instanceof NamedError.Base) {
          throw error
        }
        log.error("failed to delete file", { 
          error, 
          filePath,
          projectId: this.projectId,
          userId: this.userId 
        })
        throw new NamedError.Unknown({
          message: "Failed to delete file",
        })
      }
    }

    // Create directory
    async createDirectory(dirPath: string): Promise<void> {
      try {
        const absolutePath = this.getAbsolutePath(dirPath)
        await mkdir(absolutePath, { recursive: true })

        log.info("directory created", {
          dirPath,
          projectId: this.projectId,
          userId: this.userId,
        })
      } catch (error) {
        log.error("failed to create directory", { 
          error, 
          dirPath,
          projectId: this.projectId,
          userId: this.userId 
        })
        throw new NamedError.Unknown({
          message: "Failed to create directory",
        })
      }
    }

    // Check if file exists
    async exists(filePath: string): Promise<boolean> {
      try {
        const absolutePath = this.getAbsolutePath(filePath)
        return existsSync(absolutePath)
      } catch (error) {
        return false
      }
    }

    // Get file/directory stats
    async getStats(filePath: string): Promise<{ size: number; modifiedAt: number; type: "file" | "directory" }> {
      try {
        const absolutePath = this.getAbsolutePath(filePath)
        
        if (!existsSync(absolutePath)) {
          throw new NamedError.NotFound({
            message: "File or directory not found",
          })
        }

        const stats = await stat(absolutePath)
        return {
          size: stats.size,
          modifiedAt: stats.mtime.getTime(),
          type: stats.isDirectory() ? "directory" : "file",
        }
      } catch (error) {
        if (error instanceof NamedError.Base) {
          throw error
        }
        log.error("failed to get file stats", { 
          error, 
          filePath,
          projectId: this.projectId,
          userId: this.userId 
        })
        throw new NamedError.Unknown({
          message: "Failed to get file stats",
        })
      }
    }

    private getDepth(filePath: string): number {
      return filePath.split('/').filter(Boolean).length
    }
  }

  // Factory function to create ProjectFS instance
  export async function create(userId: string, projectId: string): Promise<ProjectFS> {
    const projectInfo = await Project.validateAccess(userId, projectId)
    return new ProjectFS(userId, projectId, projectInfo)
  }
}