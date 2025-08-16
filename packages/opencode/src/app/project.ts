import "zod-openapi/extend"
import { Log } from "../util/log"
import { Context } from "../util/context"
import { Filesystem } from "../util/filesystem"
import { Global } from "../global"
import path from "path"
import os from "os"
import { z } from "zod"
import type { Project } from "../project/project"

export namespace ProjectApp {
  const log = Log.create({ service: "project-app" })

  export const Info = z
    .object({
      hostname: z.string(),
      git: z.boolean(),
      path: z.object({
        config: z.string(),
        data: z.string(),
        root: z.string(),
        cwd: z.string(),
        state: z.string(),
      }),
      time: z.object({
        initialized: z.number().optional(),
      }),
      project: z.object({
        id: z.string(),
        userId: z.string(),
        workspacePath: z.string(),
      }),
    })
    .openapi({
      ref: "ProjectApp",
    })
  export type Info = z.infer<typeof Info>

  const ctx = Context.create<{
    info: Info
    services: Map<any, { state: any; shutdown?: (input: any) => Promise<void> }>
  }>("project-app")

  export const use = ctx.use

  const APP_JSON = "app.json"

  export type Input = {
    project: Project.Info
  }

  export const provideExisting = ctx.provide
  export async function provide<T>(input: Input, cb: (app: ProjectApp.Info) => Promise<T>) {
    log.info("creating project app context", {
      projectId: input.project.id,
      workspacePath: input.project.workspacePath,
    })

    // Check if workspace is a git repository
    const git = await Filesystem.findUp(".git", input.project.workspacePath).then(([x]) => 
      x ? path.dirname(x) : undefined
    )
    log.info("git", { git, workspacePath: input.project.workspacePath })

    // Use project-specific data directory
    const data = path.join(Global.Path.data, "project-sessions", input.project.userId, input.project.id)
    const stateFile = Bun.file(path.join(data, APP_JSON))
    const state = (await stateFile.json().catch(() => ({}))) as {
      initialized: number
    }
    await stateFile.write(JSON.stringify(state))

    const services = new Map<
      any,
      {
        state: any
        shutdown?: (input: any) => Promise<void>
      }
    >()

    // Use project workspace as root and cwd
    const root = input.project.workspacePath
    const cwd = input.project.workspacePath

    const info: Info = {
      hostname: os.hostname(),
      time: {
        initialized: state.initialized,
      },
      git: git !== undefined,
      path: {
        config: Global.Path.config,
        state: Global.Path.state,
        data,
        root,
        cwd,
      },
      project: {
        id: input.project.id,
        userId: input.project.userId,
        workspacePath: input.project.workspacePath,
      },
    }
    const app = {
      services,
      info,
    }

    return ctx.provide(app, async () => {
      try {
        const result = await cb(app.info)
        return result
      } finally {
        for (const [key, entry] of app.services.entries()) {
          if (!entry.shutdown) continue
          log.info("shutdown", { name: key })
          await entry.shutdown?.(await entry.state)
        }
      }
    })
  }

  export function state<State>(
    key: any,
    init: (app: Info) => State,
    shutdown?: (state: Awaited<State>) => Promise<void>,
  ) {
    return () => {
      const app = ctx.use()
      const services = app.services
      if (!services.has(key)) {
        log.info("registering service", { name: key })
        services.set(key, {
          state: init(app.info),
          shutdown,
        })
      }
      return services.get(key)?.state as State
    }
  }

  export function info() {
    return ctx.use().info
  }

  export async function initialize() {
    const { info } = ctx.use()
    info.time.initialized = Date.now()
    await Bun.write(
      path.join(info.path.data, APP_JSON),
      JSON.stringify({
        initialized: Date.now(),
      }),
    )
  }
}