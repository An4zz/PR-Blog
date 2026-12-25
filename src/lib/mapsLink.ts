interface Place {
  latitude: number
  longitude: number
  address?: string | null
}

/**
 * The Google Maps link for a place that wasn't given one. A street address with
 * a number is looked up by Google itself, which is closer than a pin set by hand.
 */
export function mapsLink({ latitude, longitude, address }: Place): string {
  return address && /^\d+\S*\s/.test(address)
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : `https://www.google.com/maps?q=${latitude},${longitude}`
}
