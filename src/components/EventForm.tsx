import { useState } from 'react'
import { z } from 'zod'
import {
  emptyFormState,
  emptyOccurrence,
  formErrorMessage,
  occurrenceFromPrevious,
  previewEventsFromForm,
  submitEventSchema,
  submitPayloadFromForm,
  type EventFormState,
  type SubmitEventInput,
} from '../lib/event-form'
import { EventCard } from './EventCard'
import { EventDateSlips } from './EventDateSlips'
import { YouthNameInput } from './YouthNameInput'

export function EventForm({
  knownYouthNames,
  initial = emptyFormState,
  allowMultipleDates = true,
  showPreview = false,
  submitLabel,
  savingLabel,
  cancelLabel = 'Cancel',
  errorFallback = 'Could not post the event. Check your connection and try again.',
  onCancel,
  onSubmit,
}: {
  knownYouthNames: Array<string>
  initial?: EventFormState
  allowMultipleDates?: boolean
  showPreview?: boolean
  submitLabel: string
  savingLabel: string
  cancelLabel?: string
  errorFallback?: string
  onCancel?: () => void
  onSubmit: (data: SubmitEventInput) => Promise<void>
}) {
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [multiple, setMultiple] = useState(
    allowMultipleDates && initial.occurrences.length > 1,
  )
  const [formData, setFormData] = useState<EventFormState>(initial)

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)

    try {
      const payload = submitPayloadFromForm(
        formData,
        allowMultipleDates && multiple,
      )
      submitEventSchema.parse(payload)
      await onSubmit(payload)
    } catch (err) {
      if (err instanceof z.ZodError) {
        setError(err.issues[0]?.message || 'Fill in the missing pieces and try again')
      } else {
        setError(formErrorMessage(err, errorFallback))
      }
    } finally {
      setSaving(false)
    }
  }

  const dateCount = allowMultipleDates && multiple ? formData.occurrences.length : 1
  const buttonLabel =
    dateCount === 1 ? submitLabel : `Post ${dateCount} dates for the ward`
  const previewEvents = showPreview
    ? previewEventsFromForm(formData, allowMultipleDates && multiple)
    : []

  return (
    <div>
      {error && (
        <p
          className="bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] px-3 py-3 text-[var(--danger)]"
          role="alert"
        >
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-8">
        <div>
          <label htmlFor="title" className="block text-sm font-extrabold">
            Event title
          </label>
          <input
            type="text"
            id="title"
            name="title"
            value={formData.title}
            onChange={handleChange}
            required
            className="field"
            placeholder="Football game, Choir concert, etc."
          />
        </div>

        <div className="space-y-3">
          {formData.participant_names.map((name, index) => (
            <div key={index}>
              <label
                htmlFor={`youth-name-${index}`}
                className="block text-sm font-extrabold"
              >
                {index === 0 ? 'Youth name' : `Youth #${index + 1}`}
              </label>
              <div className="flex gap-2">
                <YouthNameInput
                  id={`youth-name-${index}`}
                  value={name}
                  knownNames={knownYouthNames}
                  required={index === 0}
                  onChange={(value) => {
                    setFormData((prev) => {
                      const participant_names = [...prev.participant_names]
                      participant_names[index] = value
                      return { ...prev, participant_names }
                    })
                    setError(null)
                  }}
                />
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({
                        ...prev,
                        participant_names: prev.participant_names.filter(
                          (_, i) => i !== index,
                        ),
                      }))
                    }}
                    className="min-h-11 shrink-0 px-3 font-extrabold"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              setFormData((prev) => ({
                ...prev,
                participant_names: [...prev.participant_names, ''],
              }))
            }}
            className="text-sm font-extrabold text-[var(--marker)]"
          >
            Add another youth
          </button>
        </div>

        <EventDateSlips
          occurrences={formData.occurrences}
          multiple={allowMultipleDates && multiple}
          allowAdd={allowMultipleDates}
          onChange={(id, patch) => {
            setFormData((prev) => ({
              ...prev,
              occurrences: prev.occurrences.map((occurrence) =>
                occurrence.id === id ? { ...occurrence, ...patch } : occurrence,
              ),
            }))
            setError(null)
          }}
          onAdd={() => {
            if (!allowMultipleDates) return
            setMultiple(true)
            setFormData((prev) => ({
              ...prev,
              occurrences: [
                ...prev.occurrences,
                occurrenceFromPrevious(
                  prev.occurrences[prev.occurrences.length - 1],
                ),
              ],
            }))
          }}
          onRemove={(id) => {
            setFormData((prev) => {
              const next = prev.occurrences.filter(
                (occurrence) => occurrence.id !== id,
              )
              return {
                ...prev,
                occurrences: next.length > 0 ? next : [emptyOccurrence()],
              }
            })
          }}
        />

        <fieldset className="space-y-4">
          <legend className="font-display text-2xl">Who to call</legend>
          <p className="text-sm text-[var(--muted)]">
            Someone families can contact about this event.
          </p>
          <div>
            <label
              htmlFor="contact_name"
              className="block text-sm font-extrabold"
            >
              Name
              <span className="font-normal text-[var(--muted)]"> (optional)</span>
            </label>
            <input
              type="text"
              id="contact_name"
              name="contact_name"
              value={formData.contact_name}
              onChange={handleChange}
              className="field"
              placeholder="First and last name"
            />
          </div>
          <div>
            <label
              htmlFor="contact_phone"
              className="block text-sm font-extrabold"
            >
              Phone
              <span className="font-normal text-[var(--muted)]"> (optional)</span>
            </label>
            <input
              type="tel"
              id="contact_phone"
              name="contact_phone"
              value={formData.contact_phone}
              onChange={handleChange}
              className="field"
              placeholder="555-123-4567"
              inputMode="tel"
              autoComplete="tel"
            />
          </div>
          <div>
            <label
              htmlFor="contact_email"
              className="block text-sm font-extrabold"
            >
              Email
              <span className="font-normal text-[var(--muted)]"> (optional)</span>
            </label>
            <input
              type="email"
              id="contact_email"
              name="contact_email"
              value={formData.contact_email}
              onChange={handleChange}
              className="field"
              placeholder="name@example.com"
            />
          </div>
        </fieldset>

        <div>
          <label htmlFor="notes" className="block text-sm font-extrabold">
            Notes
          </label>
          <textarea
            id="notes"
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            rows={3}
            className="field resize-none"
            placeholder="Bring water. $5 entry fee."
          />
        </div>

        {previewEvents.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-display text-2xl">On the schedule</h2>
            <div className="pad overflow-hidden rounded-sm px-4">
              {previewEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3 pb-4">
          <button type="submit" disabled={saving} className="sticky-btn flex-1">
            {saving ? savingLabel : buttonLabel}
          </button>
          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-12 items-center px-3 font-extrabold"
            >
              {cancelLabel}
            </button>
          ) : null}
        </div>
      </form>
    </div>
  )
}
