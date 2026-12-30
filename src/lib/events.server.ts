import {
  addYouthToEvent,
  deleteEvent,
  getEventById,
  getEventEditHash,
  insertEvent,
  listEvents,
  listYouthNames,
  listYouths,
  renameYouth as renameYouthRecord,
  updateEvent as updateEventRecord,
} from './db.server'
import {
  hashEditToken,
  newEditToken,
  rememberEditTokens,
  tokenForEvent,
} from './edit-cookie.server'
import { isUpcoming, localDateTime, sortByStart } from './schedule'
import type { SubmitEventInput } from './event-form'
import type { YouthEvent } from './types'

export type CreateEventOccurrence = {
  date: string
  start_time: string
  end_time?: string
  location_name?: string
  address?: string
}

export type CreateEventInput = {
  title: string
  participant_names: Array<string>
  contact_name?: string
  contact_email?: string
  contact_phone?: string
  notes?: string
  occurrences: Array<CreateEventOccurrence>
}

export async function getUpcomingEvents(): Promise<Array<YouthEvent>> {
  const events = await listEvents()
  return sortByStart(events.filter((event) => isUpcoming(event)))
}

export async function getKnownYouthNames(): Promise<Array<string>> {
  return listYouthNames()
}

export async function getYouths(): Promise<Array<{ id: number; name: string }>> {
  return listYouths()
}

export async function getAdminEvents(): Promise<Array<YouthEvent>> {
  return listEvents()
}

function toUTCTimestamp(date: string, time: string): string {
  return localDateTime(date, time).toISOString()
}

function occurrenceTimes(occurrence: CreateEventOccurrence) {
  const starts_at = toUTCTimestamp(occurrence.date, occurrence.start_time)
  const end = occurrence.end_time?.trim()
  return {
    starts_at,
    ends_at: end ? toUTCTimestamp(occurrence.date, end) : starts_at,
  }
}

function optionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

export async function createEvent(
  input: CreateEventInput,
): Promise<YouthEvent> {
  const created: Array<YouthEvent> = []
  const tokens: Array<{ id: number; token: string }> = []
  for (const occurrence of input.occurrences) {
    const { starts_at, ends_at } = occurrenceTimes(occurrence)
    const token = newEditToken()
    const event = await insertEvent({
      title: input.title.trim(),
      participant_names: input.participant_names,
      starts_at,
      ends_at,
      location_name: occurrence.location_name?.trim(),
      address: occurrence.address?.trim(),
      contact_name: input.contact_name?.trim(),
      contact_email: input.contact_email?.trim(),
      contact_phone: input.contact_phone?.trim(),
      notes: input.notes?.trim(),
      approved: true,
      edit_token_hash: await hashEditToken(token),
    })
    created.push(event)
    tokens.push({ id: event.id, token })
  }
  if (created.length === 0) {
    throw new Error('At least one date is required')
  }
  rememberEditTokens(tokens)
  return created[0]
}

export async function canEditEvent(id: number): Promise<boolean> {
  const token = tokenForEvent(id)
  const hash = await getEventEditHash(id)
  if (!token || !hash) {
    return false
  }
  return (await hashEditToken(token)) === hash
}

export async function getEditableEventIds(
  eventIds: Array<number>,
): Promise<Array<number>> {
  const editable: Array<number> = []
  for (const id of eventIds) {
    if (await canEditEvent(id)) {
      editable.push(id)
    }
  }
  return editable
}

export async function getEditableEvent(id: number): Promise<YouthEvent | null> {
  if (!(await canEditEvent(id))) {
    return null
  }
  return getEventById(id)
}

export async function requireEventEditor(id: number): Promise<void> {
  if (!(await canEditEvent(id))) {
    throw new Error('Unauthorized')
  }
}

export async function addYouth(
  eventId: number,
  name: string,
): Promise<YouthEvent | null> {
  return addYouthToEvent(eventId, name)
}

export async function removeEvent(id: number): Promise<boolean> {
  return deleteEvent(id)
}

export async function saveEvent(
  id: number,
  input: SubmitEventInput,
): Promise<YouthEvent | null> {
  const occurrence = input.occurrences[0]
  if (!occurrence) {
    throw new Error('Add at least one date')
  }
  const { starts_at, ends_at } = occurrenceTimes(occurrence)
  return updateEventRecord(id, {
    title: input.title.trim(),
    participant_names: input.participant_names,
    starts_at,
    ends_at,
    location_name: optionalText(occurrence.location_name),
    address: optionalText(occurrence.address),
    contact_name: optionalText(input.contact_name),
    contact_email: optionalText(input.contact_email),
    contact_phone: optionalText(input.contact_phone),
    notes: optionalText(input.notes),
  })
}

export async function renameYouth(
  id: number,
  name: string,
): Promise<{ id: number; name: string }> {
  return renameYouthRecord(id, name)
}
