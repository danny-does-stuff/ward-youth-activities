import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { EventForm } from '../components/EventForm'
import { SiteChrome } from '../components/SiteChrome'
import { getWardName } from '../lib/auth.server'
import { forgetEditToken } from '../lib/edit-cookie.server'
import {
  editEventSchema,
  formStateFromEvent,
  type EditEventInput,
} from '../lib/event-form'
import {
  getEditableEvent,
  getKnownYouthNames,
  removeEvent,
  requireEventEditor,
  saveEvent,
} from '../lib/events.server'

const editSearch = z.object({
  event: z.coerce.number(),
})

const getEditPage = createServerFn({ method: 'GET' })
  .validator((data: { id: number }) => {
    return z.object({ id: z.number() }).parse(data)
  })
  .handler(async ({ data }) => {
    const event = await getEditableEvent(data.id)
    return {
      event,
      knownYouthNames: event ? await getKnownYouthNames() : [],
      wardName: getWardName(),
    }
  })

const updateOwnEventFn = createServerFn({ method: 'POST' })
  .validator((data: EditEventInput) => {
    return editEventSchema.parse(data)
  })
  .handler(async ({ data }) => {
    await requireEventEditor(data.id)
    const event = await saveEvent(data.id, data)
    if (!event) {
      throw new Error('Event not found')
    }
    return event
  })

const deleteOwnEventFn = createServerFn({ method: 'POST' })
  .validator((data: { id: number }) => {
    return z.object({ id: z.number() }).parse(data)
  })
  .handler(async ({ data }) => {
    await requireEventEditor(data.id)
    const deleted = await removeEvent(data.id)
    if (deleted) {
      forgetEditToken(data.id)
    }
    return deleted
  })

export const Route = createFileRoute('/edit')({
  component: EditPage,
  validateSearch: (search) => editSearch.parse(search),
  loaderDeps: ({ search }) => ({ event: search.event }),
  loader: async ({ deps }) => await getEditPage({ data: { id: deps.event } }),
})

function EditPage() {
  const navigate = useNavigate()
  const { event: eventId } = Route.useSearch()
  const { event, knownYouthNames, wardName } = Route.useLoaderData()

  if (!event) {
    return (
      <SiteChrome wardName={wardName} current="home">
        <div>
          <h1 className="font-display text-4xl text-[var(--magnet)]">
            Can’t edit this event
          </h1>
          <p className="mt-2 text-[var(--muted)]">
            Editing only works from the same browser that posted it.
          </p>
          <Link to="/" className="marker-link mt-4 inline-block">
            Back to schedule
          </Link>
        </div>
      </SiteChrome>
    )
  }

  return (
    <SiteChrome wardName={wardName} current="submit">
      <div>
        <h1 className="font-display text-4xl text-[var(--magnet)]">Edit event</h1>
        <p className="mt-2 text-[var(--muted)]">
          Change anything families will see on the schedule.
        </p>
        <EventForm
          key={event.id}
          knownYouthNames={knownYouthNames}
          initial={formStateFromEvent(event)}
          allowMultipleDates={false}
          submitLabel="Save event"
          savingLabel="Saving…"
          errorFallback="Could not save the event. Try again."
          onCancel={() => {
            void navigate({ to: '/', search: { event: eventId } })
          }}
          onSubmit={async (data) => {
            await updateOwnEventFn({
              data: {
                id: event.id,
                ...data,
                occurrences: data.occurrences.slice(0, 1),
              },
            })
            await navigate({
              to: '/',
              search: { event: event.id },
              resetScroll: false,
            })
          }}
        />
        <button
          type="button"
          className="mb-4 text-sm font-extrabold text-[var(--danger)]"
          onClick={async () => {
            if (!window.confirm(`Delete ${event.title}? This can't be undone.`)) {
              return
            }
            await deleteOwnEventFn({ data: { id: event.id } })
            await navigate({ to: '/' })
          }}
        >
          Delete this event
        </button>
      </div>
    </SiteChrome>
  )
}
