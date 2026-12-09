/**
 * The keys under which the MCP server's answers name people by account id, wherever they appear
 * in an answer (a task, a notification, a proposal and the changes it holds): a list of ids, an
 * eligibility expression, a map keyed by id, or one id.
 */
const PERSON_LISTS = new Set(['assignees', 'withoutReadAccess'])
const PERSON_EXPRESSIONS = new Set(['eligibility'])
const PERSON_MAPS = new Set(['loadOverrides'])
const PERSON_IDS = new Set(['accountId', 'createdBy', 'rejectedBy', 'approvedBy'])

/** Every account id the answer names under one of the person keys, each once. */
export function peopleNamedIn(answer: unknown): Set<string> {
  const found = new Set<string>()
  const strings = (value: unknown) => {
    if (typeof value === 'string') found.add(value)
    else if (Array.isArray(value)) for (const item of value) strings(item)
    else if (typeof value === 'object' && value !== null) {
      for (const item of Object.values(value)) strings(item)
    }
  }
  const walk = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item)
      return
    }
    if (typeof value !== 'object' || value === null) return
    for (const [key, item] of Object.entries(value)) {
      if (PERSON_LISTS.has(key) || PERSON_EXPRESSIONS.has(key)) strings(item)
      else if (PERSON_MAPS.has(key) && typeof item === 'object' && item !== null) {
        for (const id of Object.keys(item)) found.add(id)
      } else if (PERSON_IDS.has(key) && typeof item === 'string') found.add(item)
      else walk(item)
    }
  }
  walk(answer)
  return found
}

/** The usernames of accounts, by id, as the service layer reads them. */
export type Usernames = (accountIds: Iterable<string>) => Promise<Map<string, string>>

/**
 * The answer `json`, written as its tool writes it, with the usernames of the people it names
 * (FR-221, SRC-306): an object answer gains `people`, a map from each account id it names to
 * that person's username; a list answer is put under `key`, beside `people`. Ids that name no
 * account, such as one a proposal's change was given, are left out of the map.
 */
export async function withPeople(json: string, usernames: Usernames, key: string): Promise<string> {
  const answer: unknown = JSON.parse(json)
  const found = await usernames(peopleNamedIn(answer))
  const people: Record<string, string> = {}
  for (const id of [...found.keys()].sort()) people[id] = found.get(id) ?? ''
  const body =
    typeof answer === 'object' && answer !== null && !Array.isArray(answer)
      ? { ...answer, people }
      : { [key]: answer, people }
  return JSON.stringify(body)
}
