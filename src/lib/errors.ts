/** Best-effort message string from any thrown value (Error, Supabase object, …). */
function extractMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (err && typeof err === 'object') {
    const o = err as Record<string, unknown>
    return (
      [o.message, o.details, o.hint].filter(Boolean).join(' — ') ||
      JSON.stringify(o)
    )
  }
  return String(err)
}

/** Turn a raw error (including Supabase's non-Error objects) into a friendly,
 *  actionable message for the UI. */
export function friendlyError(err: unknown): string {
  const msg = extractMessage(err)

  // Supabase's built-in email only reaches the project's own team.
  if (/email address .*not authorized|error sending .*email/i.test(msg)) {
    return 'The site couldn’t send the email. Ask whoever runs it to check its email settings.'
  }
  if (/email rate limit/i.test(msg)) {
    return 'Too many emails have been sent. Please try again in an hour.'
  }
  if (/bucket not found/i.test(msg)) {
    return 'Photo storage isn’t set up: create a public bucket named “photos” in Supabase → Storage (or remove the photos and try again).'
  }
  if (/could not find the ('.*' column|function)/i.test(msg)) {
    return 'The database needs an update for this to work. Run supabase/setup.sql again in the Supabase SQL editor.'
  }
  // A half star, before half-stars.sql has let the rating column hold one.
  if (/type smallint: "\d\.5"/i.test(msg)) {
    return 'Half stars need a database update first. Run supabase/half-stars.sql in the Supabase SQL editor, or pick a whole star for now.'
  }
  if (/relation .* does not exist|could not find the table|schema cache/i.test(msg)) {
    return 'The database tables aren’t set up yet — run supabase/setup.sql in the Supabase SQL editor.'
  }
  // An update that matched no rows: Row Level Security hid someone else's post.
  if (/PGRST116|cannot coerce the result to a single/i.test(msg)) {
    return 'You can only change things you added yourself.'
  }
  if (/row-level security|not authorized|permission denied/i.test(msg)) {
    return 'You don’t have permission to do that — make sure you’re logged in.'
  }
  // The limits at the end of the tables in setup.sql.
  if (/violates check constraint "\w+_safe"/i.test(msg)) {
    return 'That couldn’t be saved. Something is too long, or a link isn’t a normal web link.'
  }
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(msg)) {
    return 'Couldn’t reach the database. Your Supabase project may be paused (free tier auto-pauses after inactivity) — open the Supabase dashboard and restore it, then reload.'
  }
  return msg || 'Something went wrong.'
}
