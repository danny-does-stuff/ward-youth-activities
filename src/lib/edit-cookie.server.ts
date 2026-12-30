import {
  getCookie,
  getRequestProtocol,
  setCookie,
} from '@tanstack/react-start/server'

const COOKIE_NAME = 'event_edits'
const MAX_TOKENS = 20
const MAX_AGE = 60 * 60 * 24 * 365

export type EditToken = {
  id: number
  token: string
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function newEditToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return bytesToHex(bytes)
}

export async function hashEditToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  )
  return bytesToHex(new Uint8Array(digest))
}

export function readEditTokens(): Array<EditToken> {
  const raw = getCookie(COOKIE_NAME)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((entry) => {
      if (
        !entry ||
        typeof entry !== 'object' ||
        typeof (entry as EditToken).id !== 'number' ||
        typeof (entry as EditToken).token !== 'string'
      ) {
        return []
      }
      return [{ id: (entry as EditToken).id, token: (entry as EditToken).token }]
    })
  } catch {
    return []
  }
}

function writeEditTokens(tokens: Array<EditToken>): void {
  const bounded = tokens.slice(-MAX_TOKENS)
  setCookie(COOKIE_NAME, JSON.stringify(bounded), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
    secure: getRequestProtocol() === 'https',
  })
}

export function rememberEditTokens(next: Array<EditToken>): void {
  const current = readEditTokens().filter(
    (entry) => !next.some((token) => token.id === entry.id),
  )
  writeEditTokens([...current, ...next])
}

export function forgetEditToken(id: number): void {
  writeEditTokens(readEditTokens().filter((entry) => entry.id !== id))
}

export function tokenForEvent(id: number): string | undefined {
  return readEditTokens().find((entry) => entry.id === id)?.token
}
