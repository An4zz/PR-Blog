import { useState, type ReactNode, type Ref } from 'react'
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import ItemThumb from './ItemThumb'
import type { TripItem } from '../lib/types'

/** Drop ids are day ids, plus this for the ideas list. */
const IDEAS = 'ideas'

/** The menu on each item does the same job, so screen readers aren't told about dragging. */
const silent = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
}

/** Lets items be dragged between the drop sections inside it. */
export function DragArea({
  items,
  onMove,
  children,
}: {
  items: TripItem[]
  onMove: (item: TripItem, dayId: string | null) => void
  children: ReactNode
}) {
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const dragged = items.find((i) => i.id === draggedId)
  // A few pixels of movement first, so clicks and taps still work.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 4 } })
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{ announcements: silent }}
      onDragStart={({ active }) => setDraggedId(String(active.id))}
      onDragCancel={() => setDraggedId(null)}
      onDragEnd={({ over }) => {
        setDraggedId(null)
        if (!dragged || !over) return
        const dayId = over.id === IDEAS ? null : String(over.id)
        if (dayId !== dragged.day_id) onMove(dragged, dayId)
      }}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="flex cursor-grabbing items-center gap-3 rounded-lg border-2 border-ink bg-white p-3 shadow-xl motion-safe:-rotate-2">
            <ItemThumb item={dragged} />
            <span className="line-clamp-2 min-w-0 break-words text-lg font-extrabold leading-tight">
              {dragged.name}
            </span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

/** A section that items can be dropped on: a day, or the ideas list when null. */
export function DropSection({
  dayId,
  labelledBy,
  className,
  ref,
  children,
}: {
  dayId: string | null
  labelledBy: string
  className: string
  ref?: Ref<HTMLElement>
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dayId ?? IDEAS })
  return (
    <div
      ref={setNodeRef}
      className={`rounded-2xl ${isOver ? 'outline-4 outline-offset-2 outline-lagoon' : ''}`}
    >
      <section ref={ref} aria-labelledby={labelledBy} className={className}>
        {children}
      </section>
    </div>
  )
}
