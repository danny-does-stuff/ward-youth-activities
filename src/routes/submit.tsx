import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { EventForm } from '../components/EventForm'
import { SiteChrome } from '../components/SiteChrome'
import { getWardName } from '../lib/auth.server'
import { submitEventSchema, type SubmitEventInput } from '../lib/event-form'
import { createEvent, getKnownYouthNames } from '../lib/events.server'

const submitEvent = createServerFn({ method: 'POST' })
  .validator((data: SubmitEventInput) => {
    return submitEventSchema.parse(data)
  })
  .handler(async ({ data }) => {
    return createEvent(data)
  })

const getSubmitPage = createServerFn({ method: 'GET' }).handler(async () => ({
  knownYouthNames: await getKnownYouthNames(),
  wardName: getWardName(),
}))

export const Route = createFileRoute('/submit')({
  component: SubmitPage,
  loader: async () => await getSubmitPage(),
})

function SubmitPage() {
  const navigate = useNavigate()
  const { knownYouthNames, wardName } = Route.useLoaderData()

  return (
    <SiteChrome wardName={wardName} current="submit">
      <div>
        <h1 className="font-display text-4xl text-[var(--magnet)]">Add event</h1>
        <p className="mt-2 max-w-prose text-[var(--muted)]">
          Got a game, recital, or concert coming up? Post it here so the ward
          can come support you!
        </p>

        <EventForm
          knownYouthNames={knownYouthNames}
          showPreview
          submitLabel="Post it for the ward"
          savingLabel="Posting…"
          cancelLabel="Back to schedule"
          onCancel={() => {
            void navigate({ to: '/' })
          }}
          onSubmit={async (data) => {
            const created = await submitEvent({ data })
            await navigate({
              to: '/',
              search: { event: created.id, posted: true },
              resetScroll: false,
            })
          }}
        />
      </div>
    </SiteChrome>
  )
}
