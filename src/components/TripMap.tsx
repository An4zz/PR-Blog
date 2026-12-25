import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import L from 'leaflet'
import Modal from './Modal'
import { secondaryButton } from './tripStyles'
import { useLocations } from '../hooks/useLocations'
import { categoryIcon } from '../lib/leaflet'
import { dayLabel, tripPlaces } from '../lib/trips'
import type { TripWithDetails } from '../lib/types'

/** Button that opens a map of the trip's places. Hidden when there are none. */
export default function TripMap({ trip }: { trip: TripWithDetails }) {
  const { locations } = useLocations()
  const [open, setOpen] = useState(false)
  const places = tripPlaces(trip, locations)
  if (places.length === 0) return null

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={secondaryButton}>
        See it on the map
      </button>
      {open && (
        <Modal
          label="Trip map"
          onClose={() => setOpen(false)}
          className="items-center bg-black/50"
        >
          <div className="flex h-full max-h-[44rem] w-full max-w-4xl flex-col gap-3 rounded-2xl bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="min-w-0 break-words text-lg font-bold text-slate-900">
                {trip.title}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={secondaryButton}
              >
                Close
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden rounded-lg">
              <MapContainer
                bounds={L.latLngBounds(places.map((p) => [p.latitude, p.longitude]))}
                boundsOptions={{ padding: [40, 40], maxZoom: 14 }}
                scrollWheelZoom
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {places.map(({ item, category, latitude, longitude }) => (
                  <Marker
                    key={item.id}
                    position={[latitude, longitude]}
                    icon={categoryIcon(category)}
                    title={item.name}
                  >
                    <Popup>
                      <div className="flex flex-col gap-1 text-sm">
                        <strong>{item.name}</strong>
                        <span className="text-slate-600">
                          {dayLabel(trip, item.day_id) ??
                            (trip.status === 'finished' ? 'Also did' : 'Idea')}
                        </span>
                        {item.location_id && (
                          <Link
                            to={`/location/${item.location_id}`}
                            className="font-medium text-sky-700 hover:underline"
                          >
                            View details
                          </Link>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
