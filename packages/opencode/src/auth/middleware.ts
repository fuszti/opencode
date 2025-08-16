import { Context } from "hono"
import { NamedError } from "../util/error"

export namespace AuthMiddleware {
  // Simple mock user context for demo purposes
  // In production, this would integrate with a real auth system
  export interface User {
    id: string
    email: string
    name: string
  }

  // Mock user extraction from headers or session
  export function extractUser(c: Context): User {
    // In production, this would:
    // 1. Verify JWT token or session
    // 2. Extract user from database
    // 3. Handle auth errors properly

    // For demo purposes, create a mock user
    const userId = c.req.header('x-user-id') || 'demo-user'
    const email = c.req.header('x-user-email') || 'demo@opencode.ai'
    const name = c.req.header('x-user-name') || 'Demo User'

    return {
      id: userId,
      email,
      name,
    }
  }

  // Middleware to add user context to requests
  export function addUserContext() {
    return async (c: Context, next: () => Promise<void>) => {
      try {
        const user = extractUser(c)
        c.set('user', user)
        await next()
      } catch (error) {
        throw new NamedError.Unauthorized({
          message: "Authentication required",
        })
      }
    }
  }

  // Validate that user can access a project
  export function validateProjectAccess(userId: string, projectUserId: string): void {
    if (userId !== projectUserId) {
      throw new NamedError.Forbidden({
        message: "Access denied to this project",
      })
    }
  }
}