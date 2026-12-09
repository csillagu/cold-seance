import fastJsonStringify from 'fast-json-stringify'
import type { Tool } from '@modelcontextprotocol/sdk/types.js'
import type { Caller } from '../service/caller.ts'
import { ServiceError } from '../service/errors.ts'
import { isUuid } from '../service/system-admins.ts'

/** What each tool is given: its arguments, as the agent sent them, each still to be checked. */
export type ToolArguments = Record<string, unknown>

/** One tool of the MCP server: how it is described to the agent, and what it does. */
export interface ToolDefinition {
  tool: Tool
  call(caller: Caller, args: ToolArguments): Promise<string>
}

/**
 * Writes a value as JSON by `schema`, as Fastify writes a response by its route's schema. The
 * schemas are declared `as const` for the routes; the copy given to the compiler is a plain one.
 */
export function serializer(schema: object): (value: unknown) => string {
  const compiled: (value: unknown) => string = fastJsonStringify(JSON.parse(JSON.stringify(schema)))
  return compiled
}

/** A tool's id argument, refused as the REST API refuses an id that is not one. */
export function idArgument(value: unknown, name: string): string {
  if (typeof value !== 'string' || !isUuid(value)) {
    throw new ServiceError('invalid', `${name} must be an id`)
  }
  return value
}

export const uuid = { type: 'string', format: 'uuid' } as const
