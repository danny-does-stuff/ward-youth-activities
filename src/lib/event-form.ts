import { z } from 'zod'
import { localDateTime, wallDateTime } from './schedule'
import type { YouthEvent } from './types'

export type EventOccurrence = {
  id: string
  date: string
  start_time: string
  end_time: string
  location_name: string
  address: string
}

export type EventFormState = {
  title: string
  participant_names: Array<string>
  contact_name: string
  contact_email: string
  contact_phone: string
  notes: string
  occurrences: Array<EventOccurrence>
}

export function newOccurrenceId(): string {
  return crypto.randomUUID()
}

export function emptyOccurrence(): EventOccurrence {
  return {
    id: 'first',
    date: '',
    start_time: '',
    end_time: '',
    location_name: '',
    address: '',
  }
}

export function occurrenceFromPrevious(previous: EventOccurrence): EventOccurrence {
  return {
    id: newOccurrenceId(),
    date: '',
    start_time: previous.start_time,
    end_time: previous.end_time,
    location_name: previous.location_name,
    address: previous.address,
  }
}

export const emptyFormState: EventFormState = {
  title: '',
  participant_names: [''],
  contact_name: '',
  contact_email: '',
  contact_phone: '',
  notes: '',
  occurrences: [emptyOccurrence()],
}

export function formStateFromEvent(event: YouthEvent): EventFormState {
  const start = wallDateTime(event.starts_at)
  const end = wallDateTime(event.ends_at)
  const sameTime =
    new Date(event.starts_at).getTime() === new Date(event.ends_at).getTime()
  return {
    title: event.title,
    participant_names:
      event.participant_names.length > 0 ? event.participant_names : [''],
    contact_name: event.contact_name ?? '',
    contact_email: event.contact_email ?? '',
    contact_phone: event.contact_phone ?? '',
    notes: event.notes ?? '',
    occurrences: [
      {
        id: 'first',
        date: start.date,
        start_time: start.time,
        end_time: sameTime ? '' : end.time,
        location_name: event.location_name ?? '',
        address: event.address ?? '',
      },
    ],
  }
}

export function submitPayloadFromForm(
  formData: EventFormState,
  multiple: boolean,
): SubmitEventInput {
  const occurrences = multiple
    ? formData.occurrences
    : formData.occurrences.slice(0, 1)
  return {
    title: formData.title,
    participant_names: formData.participant_names.filter(
      (name) => name.trim().length > 0,
    ),
    contact_name: formData.contact_name,
    contact_email: formData.contact_email,
    contact_phone: formData.contact_phone,
    notes: formData.notes,
    occurrences: occurrences.map(
      ({ date, start_time, end_time, location_name, address }) => ({
        date,
        start_time,
        end_time: end_time.trim() || undefined,
        location_name,
        address,
      }),
    ),
  }
}

function refineEndAfterStart(
  occurrence: { date: string; start_time: string; end_time?: string },
  ctx: z.RefinementCtx,
) {
  const end = occurrence.end_time?.trim()
  if (!end) return
  if (
    localDateTime(occurrence.date, end) <=
    localDateTime(occurrence.date, occurrence.start_time)
  ) {
    ctx.addIssue({
      code: 'custom',
      message: 'End time needs to be after the start time',
      path: ['end_time'],
    })
  }
}

export const eventTitleSchema = z.string().trim().min(1, 'Add an event title')

export const eventWhenSchema = z
  .object({
    date: z.string().min(1, 'Choose a date'),
    start_time: z.string().min(1, 'Choose a start time'),
    end_time: z.string().optional(),
  })
  .superRefine(refineEndAfterStart)

export type EventWhenInput = z.infer<typeof eventWhenSchema>

const occurrenceSchema = eventWhenSchema.and(
  z.object({
    location_name: z.string().trim().optional(),
    address: z.string().trim().optional(),
  }),
)

export const submitEventSchema = z.object({
  title: eventTitleSchema,
  participant_names: z
    .array(z.string().trim().min(1, 'Add at least one youth'))
    .min(1, 'Add at least one youth'),
  contact_name: z.string().trim().optional(),
  contact_email: z
    .string()
    .trim()
    .email('Email needs an @ — try name@example.com')
    .optional()
    .or(z.literal('')),
  contact_phone: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  occurrences: z.array(occurrenceSchema).min(1, 'Add at least one date'),
})

export type SubmitEventInput = z.infer<typeof submitEventSchema>

export const editEventSchema = submitEventSchema.extend({
  id: z.number(),
  occurrences: z.array(occurrenceSchema).length(1, 'Edit one date at a time'),
})

export type EditEventInput = z.infer<typeof editEventSchema>

export const youthNameSchema = z.object({
  id: z.number(),
  name: z.string().trim().min(1, 'Youth name is required'),
})
