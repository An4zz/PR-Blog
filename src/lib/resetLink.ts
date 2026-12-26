/**
 * What a password reset email's link brought back. `tokens` log that account in
 * so it can pick a new password; without them the link was used or has expired.
 */
export interface ResetLink {
  tokens: { access_token: string; refresh_token: string } | null
}

/**
 * Reads the reset link out of the address and opens the reset page instead.
 *
 * Supabase puts its answer after the #, which is also where the router keeps
 * the page. This runs before either starts, so neither misreads it and the
 * login tokens don't stay in the address or the browser history.
 */
function takeResetLink(): ResetLink | null {
  const { hash } = window.location
  if (hash.startsWith('#/')) return null

  const params = new URLSearchParams(hash.slice(1))
  const failed = params.has('error_code')
  if (!failed && params.get('type') !== 'recovery') return null

  window.history.replaceState(null, '', '#/reset-password')
  const access_token = params.get('access_token')
  const refresh_token = params.get('refresh_token')
  return {
    tokens:
      !failed && access_token && refresh_token ? { access_token, refresh_token } : null,
  }
}

export const resetLink = takeResetLink()
