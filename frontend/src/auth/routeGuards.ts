/**
 * Restricts post-login/post-register redirects to safe relative internal application paths,
 * rejecting protocol-relative or external URLs to guard against open redirects.
 */
export function resolveSafeRedirectPath(rawRedirect: string | null, fallback = '/dashboard'): string {
  if (!rawRedirect) return fallback;
  if (!rawRedirect.startsWith('/') || rawRedirect.startsWith('//')) {
    return fallback;
  }
  return rawRedirect;
}
