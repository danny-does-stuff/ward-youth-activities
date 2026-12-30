import { EventCard } from './EventCard'
import type { DayGroup } from '../lib/schedule'

export function EventDayPad({
  group,
  highlightId,
  knownYouthNames,
  onAddYouth,
  onDelete,
  onEdit,
  editableIds,
}: {
  group: DayGroup
  highlightId?: number
  knownYouthNames: Array<string>
  onAddYouth: (eventId: number, name: string) => Promise<void>
  onDelete?: (eventId: number) => Promise<void>
  onEdit?: (eventId: number) => void
  editableIds?: Array<number>
}) {
  return (
    <div className="pad overflow-hidden rounded-sm">
      <h3 className="font-display bg-[color-mix(in_srgb,var(--marker)_12%,transparent)] px-4 py-2 text-xl tracking-wide">
        {group.label}
      </h3>
      <div>
        {group.events.map((event, index) => {
          const highlighted = event.id === highlightId
          const canManage = !editableIds || editableIds.includes(event.id)
          return (
            <div
              key={event.id}
              className={
                highlighted
                  ? 'bg-[color-mix(in_srgb,var(--sticky)_42%,transparent)]'
                  : undefined
              }
            >
              <div className="px-4">
                <EventCard
                  event={event}
                  defaultOpen={highlighted}
                  isLast={index === group.events.length - 1}
                  knownYouthNames={knownYouthNames}
                  onAddYouth={(name) => onAddYouth(event.id, name)}
                  onDelete={
                    onDelete && canManage ? () => onDelete(event.id) : undefined
                  }
                  onEdit={
                    onEdit && canManage ? () => onEdit(event.id) : undefined
                  }
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
