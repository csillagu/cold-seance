import { describe, expect, it } from 'vitest'
import { PROPOSAL_CHANGE_KINDS } from '../db/schema.ts'
import { changeSchemas, proposalInputSchema } from './proposal-schema.ts'

describe("the MCP server's proposal schema (FR-232)", () => {
  it('describes every kind of change a proposal can hold, and no other', () => {
    const kinds = changeSchemas.map((schema) => schema.properties.kind.const)
    expect(kinds).toEqual([...PROPOSAL_CHANGE_KINDS])
  })

  it('takes the groups and a title, and nothing else', () => {
    expect(proposalInputSchema.required).toEqual(['groups'])
    expect(Object.keys(proposalInputSchema.properties)).toEqual(['groups', 'title'])
    expect(proposalInputSchema.additionalProperties).toBe(false)
  })
})
