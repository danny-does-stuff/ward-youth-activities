import { useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { EventDayPad } from '../components/EventDayPad'
import { EventForm } from '../components/EventForm'
import { SiteChrome } from '../components/SiteChrome'
import {
  getWardName,
  isAdminAuthenticated,
  loginAdmin,
  logoutAdmin,
  requireAdmin,
} from '../lib/auth.server'
import { addYouthFn } from '../lib/event-actions'
import {
  editEventSchema,
  formStateFromEvent,
  youthNameSchema,
  type EditEventInput,
} from '../lib/event-form'
import {
  getAdminEvents,
  getKnownYouthNames,
  getYouths,
  removeEvent,
  renameYouth,
  saveEvent,
} from '../lib/events.server'
import { groupByDay, isUpcoming } from '../lib/schedule'

const adminSearch = z.object({
  edit: z.coerce.number().optional(),
})

const getAdminPage = createServerFn({ method: 'GET' }).handler(async () => {
  const authenticated = await isAdminAuthenticated()
  if (!authenticated) {
    return {
      authenticated,
      wardName: getWardName(),
      events: [],
      knownYouthNames: [],
      youths: [],
    }
  }
  const [events, knownYouthNames, youths] = await Promise.all([
    getAdminEvents(),
    getKnownYouthNames(),
    getYouths(),
  ])
  return {
    authenticated,
    wardName: getWardName(),
    events,
    knownYouthNames,
    youths,
  }
})

const loginFn = createServerFn({ method: 'POST' })
  .validator((data: { password: string }) => {
    return z.object({ password: z.string().min(1) }).parse(data)
  })
  .handler(async ({ data }) => {
    const ok = await loginAdmin(data.password)
    if (!ok) {
      throw new Error('Invalid password')
    }
    return { ok: true }
  })

const logoutFn = createServerFn({ method: 'POST' }).handler(() => {
  logoutAdmin()
  return { ok: true }
})

const deleteFn = createServerFn({ method: 'POST' })
  .validator((data: { id: number }) => {
    return z.object({ id: z.number() }).parse(data)
  })
  .handler(async ({ data }) => {
    await requireAdmin()
    return removeEvent(data.id)
  })

const updateEventFn = createServerFn({ method: 'POST' })
  .validator((data: EditEventInput) => {
    return editEventSchema.parse(data)
  })
  .handler(async ({ data }) => {
    await requireAdmin()
    const event = await saveEvent(data.id, data)
    if (!event) {
      throw new Error('Event not found')
    }
    return event
  })

const renameYouthFn = createServerFn({ method: 'POST' })
  .validator((data: { id: number; name: string }) => {
    return youthNameSchema.parse(data)
  })
  .handler(async ({ data }) => {
    await requireAdmin()
    return renameYouth(data.id, data.name)
  })

export const Route = createFileRoute('/admin')({
  component: AdminPage,
  validateSearch: (search) => adminSearch.parse(search),
  loader: async () => await getAdminPage(),
})

function AdminPage() {
  const router = useRouter()
  const { edit: editingId } = Route.useSearch()
  const { authenticated, events, knownYouthNames, youths, wardName } =
    Route.useLoaderData()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [youthDrafts, setYouthDrafts] = useState<Record<number, string>>({})
  const [youthError, setYouthError] = useState<string | null>(null)
  const [savingYouthId, setSavingYouthId] = useState<number | null>(null)

  const upcoming = groupByDay(events.filter((event) => isUpcoming(event)))
  const past = groupByDay(
    events.filter((event) => !isUpcoming(event)),
  ).reverse()
  const editingEvent = events.find((event) => event.id === editingId)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await loginFn({ data: { password } })
      setPassword('')
      await router.invalidate()
    } catch {
      setError('That password did not match. Try again.')
    }
  }

  async function handleLogout() {
    await logoutFn()
    await router.invalidate()
  }

  async function handleDelete(id: number) {
    await deleteFn({ data: { id } })
    await router.invalidate()
  }

  async function handleAddYouth(eventId: number, name: string) {
    await addYouthFn({ data: { eventId, name } })
    await router.invalidate()
  }

  async function openEditor(id: number) {
    await router.navigate({ to: '/admin', search: { edit: id } })
  }

  async function closeEditor() {
    await router.navigate({ to: '/admin', search: {} })
  }

  async function handleRenameYouth(id: number) {
    const drafted = Object.hasOwn(youthDrafts, id) ? youthDrafts[id] : undefined
    const name = drafted ?? youths.find((youth) => youth.id === id)?.name ?? ''
    setYouthError(null)
    setSavingYouthId(id)
    try {
      const parsed = youthNameSchema.parse({ id, name })
      await renameYouthFn({ data: parsed })
      setYouthDrafts((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      await router.invalidate()
    } catch (err) {
      if (err instanceof z.ZodError) {
        setYouthError(err.issues[0]?.message || 'Youth name is required')
      } else if (err instanceof Error && err.message) {
        setYouthError(err.message)
      } else {
        setYouthError('Could not save that youth name.')
      }
    } finally {
      setSavingYouthId(null)
    }
  }

  if (!authenticated) {
    return (
      <SiteChrome wardName={wardName} current="admin">
        <div className="mx-auto max-w-md">
          <Link to="/" className="marker-link">
            Schedule
          </Link>
          <h1 className="mt-6 font-display text-4xl text-[var(--magnet)]">
            Leaders
          </h1>
          <p className="mt-2 text-[var(--muted)]">
            Sign in to fix an event or take down a mistake.
          </p>
          {error && (
            <p className="mt-4 text-[var(--danger)]" role="alert">
              {error}
            </p>
          )}
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <label htmlFor="password" className="block text-sm font-extrabold">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field"
            />
            <button type="submit" className="sticky-btn w-full">
              Sign in
            </button>
          </form>
        </div>
      </SiteChrome>
    )
  }

  if (editingEvent) {
    return (
      <SiteChrome wardName={wardName} current="admin">
        <div className="mx-auto max-w-xl">
          <h1 className="font-display text-4xl text-[var(--magnet)]">
            Edit event
          </h1>
          <p className="mt-2 text-[var(--muted)]">
            Change anything families will see on the schedule.
          </p>
          <EventForm
            key={editingEvent.id}
            knownYouthNames={knownYouthNames}
            initial={formStateFromEvent(editingEvent)}
            allowMultipleDates={false}
            submitLabel="Save event"
            savingLabel="Saving…"
            errorFallback="Could not save the event. Try again."
            onCancel={closeEditor}
            onSubmit={async (data) => {
              await updateEventFn({
                data: {
                  id: editingEvent.id,
                  ...data,
                  occurrences: data.occurrences.slice(0, 1),
                },
              })
              await router.invalidate()
              await closeEditor()
            }}
          />
        </div>
      </SiteChrome>
    )
  }

  return (
    <SiteChrome wardName={wardName} current="admin">
      <div className="mx-auto max-w-xl space-y-8">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-4xl text-[var(--magnet)]">
              Leaders
            </h1>
            <p className="mt-1 text-[var(--muted)]">
              New posts already show on the schedule. Edit an event or delete a mistake.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-11 font-extrabold"
          >
            Sign out
          </button>
        </div>

        <Link to="/" className="marker-link">
          View the schedule
        </Link>

        <section className="space-y-4">
          <h2 className="font-display text-3xl">On the schedule</h2>
          {upcoming.length === 0 ? (
            <p className="text-[var(--muted)]">
              Nothing upcoming. The public schedule is empty too.
            </p>
          ) : (
            upcoming.map((group) => (
              <EventDayPad
                key={group.key}
                group={group}
                knownYouthNames={knownYouthNames}
                onAddYouth={handleAddYouth}
                onDelete={handleDelete}
                onEdit={openEditor}
              />
            ))
          )}
        </section>

        {past.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-3xl">Past</h2>
            {past.map((group) => (
              <EventDayPad
                key={group.key}
                group={group}
                knownYouthNames={knownYouthNames}
                onAddYouth={handleAddYouth}
                onDelete={handleDelete}
                onEdit={openEditor}
              />
            ))}
          </section>
        )}

        <section className="space-y-4">
          <h2 className="font-display text-3xl">Youth names</h2>
          <p className="text-[var(--muted)]">
            Rename a youth here and every event that lists them updates too.
          </p>
          {youthError && (
            <p className="text-[var(--danger)]" role="alert">
              {youthError}
            </p>
          )}
          {youths.length === 0 ? (
            <p className="text-[var(--muted)]">No youth names yet.</p>
          ) : (
            <ul className="space-y-3">
              {youths.map((youth) => (
                <li key={youth.id} className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor={`youth-record-${youth.id}`}
                      className="block text-sm font-extrabold"
                    >
                      Youth name
                    </label>
                    <input
                      id={`youth-record-${youth.id}`}
                      className="field"
                      value={youthDrafts[youth.id] ?? youth.name}
                      onChange={(e) => {
                        setYouthDrafts((prev) => ({
                          ...prev,
                          [youth.id]: e.target.value,
                        }))
                        setYouthError(null)
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="sticky-btn text-base"
                    disabled={savingYouthId === youth.id}
                    onClick={() => handleRenameYouth(youth.id)}
                  >
                    {savingYouthId === youth.id ? 'Saving…' : 'Save'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </SiteChrome>
  )
}
