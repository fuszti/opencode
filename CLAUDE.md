# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

- **Install**: `bun install`
- **Dev (CLI)**: `bun dev` - runs opencode CLI in development mode
- **Typecheck**: `bun run typecheck` - checks types across all workspaces
- **Test**: `bun test` - runs all tests in the opencode package
- **Single test**: `bun test test/tool/tool.test.ts` - runs specific test file

## Architecture Overview

This is **opencode**, an AI coding agent built for the terminal. It's a monorepo with a client/server architecture using TypeScript and Bun.

### Core Packages Structure

- **`packages/opencode/`** - Main CLI application and server
  - `src/cli/` - CLI commands and UI components
  - `src/server/` - HTTP server with OpenAPI endpoints
  - `src/session/` - Session management and message handling
  - `src/tool/` - Core tools (bash, edit, grep, etc.)
  - `src/provider/` - LLM provider integrations (Anthropic, OpenAI, etc.)
  - `src/agent/` - Agent system for task delegation
- **`packages/tui/`** - Terminal UI written in Go using Bubble Tea
- **`packages/sdk/`** - SDK for Go and JavaScript clients
- **`cloud/`** - Cloud infrastructure components (auth, billing, web interface)

### Key Components

**Session Management**: Messages are handled through `MessageV2` with support for streaming responses and tool execution.

**Tool System**: Tools are defined using `Tool.define()` with Zod schema validation. Each tool has a corresponding `.txt` file with prompt instructions.

**Provider Integration**: Supports multiple LLM providers through a unified interface in `src/provider/`. Models are configured via `models.ts`.

**Agent System**: Hierarchical agents can be spawned for specialized tasks using the Task tool.

### Important Patterns

- Use namespace-based organization (`Tool.define()`, `Session.create()`)
- Zod schemas for validation, TypeScript interfaces for structure
- Result patterns for error handling, avoid throwing exceptions in tools
- Relative imports for local modules, named imports preferred
- File watching and LSP integration for real-time code analysis

### Configuration

- Main config in `opencode.json` at project root
- Environment-specific settings via SST config in `sst.config.ts`
- Workspace configuration supports monorepo development with Bun workspaces

### Testing

Tests are located in `packages/opencode/test/` with snapshot testing for tool outputs. Use `bun test` to run all tests or specify individual test files.