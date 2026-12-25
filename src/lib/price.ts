/** What each price from 1 to 5 means, for one person. */
const PRICES = [
  'free or under $10',
  '$10 to $20',
  '$20 to $50',
  '$50 to $100',
  'over $100',
]

/** "$20 to $50 per person". */
export function priceMeaning(price: number): string {
  return `${PRICES[price - 1]} per person`
}
