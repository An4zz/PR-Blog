import { useState } from 'react'
import ErrorNote from './ErrorNote'
import FactsPicker from './FactsPicker'
import { primaryButton, secondaryButton, sectionTitle, textButton } from './tripStyles'
import { typesOf } from '../data/categories'
import { factsFrom } from '../data/facts'
import { saveFacts } from '../data/locations'
import { useAction } from '../hooks/useAction'
import type { FactId, Location } from '../lib/types'

/** A place's facts. Anyone logged in can correct them, whoever added the place. */
export default function QuickFacts({
  place,
  canChange,
  onSaved,
}: {
  place: Location
  canChange: boolean
  onSaved: () => Promise<void>
}) {
  const facts = factsFrom(place.facts)
  const [draft, setDraft] = useState<FactId[] | null>(null)
  const { busy, error, run } = useAction()

  // Without the column there is nowhere to save to yet.
  const editable = canChange && place.facts !== undefined
  if (facts.length === 0 && !editable) return null

  async function save(next: FactId[]) {
    const saved = await run(async () => {
      await saveFacts(place.id, next)
      await onSaved()
    })
    if (saved) setDraft(null)
  }

  return (
    <section aria-labelledby="facts" className="pb-3 pt-5 md:pb-10 md:pt-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="facts" className={sectionTitle}>
          Good to know
        </h2>
        {editable && !draft && (
          <button
            type="button"
            onClick={() => setDraft(facts.map((f) => f.id))}
            className={textButton}
          >
            {facts.length > 0 ? 'Change' : 'Add quick facts'}
          </button>
        )}
      </div>

      {draft ? (
        <div className="flex flex-col gap-4 rounded-2xl bg-mist p-4 md:p-5">
          <p>Pick what you know. Leave the rest blank.</p>
          <FactsPicker types={typesOf(place)} value={draft} onChange={setDraft} />
          <ErrorNote message={error} />
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => save(draft)}
              className={primaryButton}
            >
              {busy ? 'Saving…' : 'Save facts'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setDraft(null)}
              className={secondaryButton}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : facts.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {facts.map((f) => (
            <li
              key={f.id}
              // The things to plan around stand apart from the good news.
              className={`rounded-full border-2 px-3.5 py-1 font-bold ${
                f.not ? 'border-dashed border-ink' : 'border-mist bg-mist'
              }`}
            >
              {f.label}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-soft">Is there parking? Are there bathrooms?</p>
      )}
    </section>
  )
}
