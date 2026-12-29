/** The most characters each kind of text can have. The database enforces the same
 *  or slightly roomier limits: see "Safe text" in supabase/setup.sql. */
export const MAX = {
  /** Names of places, trips and days. */
  name: 200,
  /** Someone's name on a trip or on feedback. */
  person: 100,
  /** The name on an account. */
  account: 60,
  address: 300,
  /** Notes, comments and other longer writing. */
  text: 5000,
} as const
