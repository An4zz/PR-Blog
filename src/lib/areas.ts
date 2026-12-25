import { distanceMeters } from './geo'

/** Farthest a place can be from a town below and still be labeled with it. */
const MAX_DISTANCE_M = 25_000

/** Approximate town centers, used to label places without an online lookup. */
const TOWNS: [name: string, lat: number, lng: number][] = [
  ['Adjuntas', 18.163, -66.723],
  ['Aguada', 18.379, -67.188],
  ['Aguadilla', 18.43, -67.154],
  ['Aibonito', 18.14, -66.266],
  ['Añasco', 18.283, -67.14],
  ['Arecibo', 18.472, -66.716],
  ['Arroyo', 17.966, -66.061],
  ['Barceloneta', 18.451, -66.539],
  ['Barranquitas', 18.187, -66.306],
  ['Bayamón', 18.399, -66.155],
  ['Cabo Rojo', 18.087, -67.146],
  ['Caguas', 18.234, -66.035],
  ['Camuy', 18.484, -66.845],
  ['Carolina', 18.381, -65.957],
  ['Cayey', 18.112, -66.166],
  ['Ceiba', 18.264, -65.649],
  ['Ciales', 18.336, -66.469],
  ['Coamo', 18.08, -66.358],
  ['Condado', 18.457, -66.073],
  ['Culebra', 18.303, -65.301],
  ['Dorado', 18.459, -66.268],
  ['Fajardo', 18.326, -65.652],
  ['Guánica', 17.972, -66.908],
  ['Guayama', 17.984, -66.114],
  ['Guayanilla', 18.019, -66.792],
  ['Guaynabo', 18.358, -66.111],
  ['Hatillo', 18.486, -66.825],
  ['Humacao', 18.15, -65.827],
  ['Isabela', 18.501, -67.024],
  ['Isla Verde', 18.444, -66.018],
  ['Jayuya', 18.219, -66.592],
  ['La Parguera', 17.975, -67.047],
  ['Lajas', 18.05, -67.059],
  ['Lares', 18.295, -66.878],
  ['Loíza', 18.431, -65.88],
  ['Luquillo', 18.373, -65.717],
  ['Manatí', 18.428, -66.492],
  ['Maricao', 18.181, -66.98],
  ['Maunabo', 18.007, -65.899],
  ['Mayagüez', 18.201, -67.14],
  ['Moca', 18.395, -67.113],
  ['Morovis', 18.326, -66.407],
  ['Naguabo', 18.212, -65.735],
  ['Old San Juan', 18.466, -66.112],
  ['Orocovis', 18.227, -66.391],
  ['Patillas', 18.006, -66.016],
  ['Peñuelas', 18.058, -66.722],
  ['Ponce', 18.011, -66.614],
  ['Quebradillas', 18.474, -66.938],
  ['Rincón', 18.34, -67.25],
  ['Río Grande', 18.38, -65.831],
  ['Salinas', 17.978, -66.298],
  ['San Germán', 18.081, -67.041],
  ['San Juan', 18.42, -66.06],
  ['San Sebastián', 18.337, -66.99],
  ['Santa Isabel', 17.966, -66.405],
  ['Santurce', 18.443, -66.065],
  ['Utuado', 18.266, -66.7],
  ['Vega Baja', 18.444, -66.387],
  ['Vieques', 18.126, -65.44],
  ['Villalba', 18.127, -66.492],
  ['Yabucoa', 18.05, -65.879],
  ['Yauco', 18.035, -66.85],
]

/** The nearest town in or around Puerto Rico, or null if it's somewhere else. */
export function areaFor(lat: number, lng: number): string | null {
  let best: string | null = null
  let bestDistance = MAX_DISTANCE_M
  for (const [name, townLat, townLng] of TOWNS) {
    const d = distanceMeters({ lat, lng }, { lat: townLat, lng: townLng })
    if (d < bestDistance) {
      best = name
      bestDistance = d
    }
  }
  return best
}
