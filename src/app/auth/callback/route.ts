import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

/**
 * Only allow redirecting to a same-site relative path. Rejects absolute
 * URLs and protocol-relative paths (e.g. "//evil.com") that could
 * otherwise be used for an open redirect via a crafted ?next= value.
 */
function sanitizeNext(next: string | null): string {
  if (!next) return '/dashboard'
  if (!next.startsWith('/') || next.startsWith('//')) return '/dashboard'
  if (
    next.startsWith('/login') ||
    next.startsWith('/signup') ||
    next.startsWith('/forgot-password') ||
    next.startsWith('/auth')
  ) {
    return '/dashboard'
  }
  return next
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = sanitizeNext(searchParams.get('next'))
  const errorParam = searchParams.get('error')
  const errorDescription = searchParams.get('error_description')

  console.log('[Auth Callback]', {
    hasCode: !!code,
    error: errorParam,
    errorDescription,
    origin,
  })

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && data?.session) {
      const user = data.session.user
      const providerToken = data.session.provider_token
      if (user && providerToken) {
        const appMetadata = user.app_metadata || {}
        if (appMetadata.provider === 'github') {
          try {
            await supabase.from('user_credentials').upsert({
              user_id: user.id,
              github_token: providerToken,
              github_user: {
                login: user.user_metadata?.user_name || user.user_metadata?.preferred_username || user.email,
                avatar_url: user.user_metadata?.avatar_url,
                name: user.user_metadata?.full_name || user.user_metadata?.name,
              },
              updated_at: new Date().toISOString(),
            })
          } catch (dbErr) {
            console.warn("Notice: user_credentials upsert bypassed in callback:", dbErr)
          }
        }
      }
      const response = NextResponse.redirect(`${origin}${next}`)
      response.cookies.delete('autogenesis_guest_session')
      return response
    } else if (error) {
      const isConflict =
        error.message.includes('linking domain') ||
        error.message.includes('Multiple accounts') ||
        error.message.includes('conflict');
      const errParams = new URLSearchParams({
        error: isConflict ? 'account_conflict' : 'exchange_failed',
        error_description: error.message,
        ...(isConflict ? { conflict: 'true' } : {}),
      })
      return NextResponse.redirect(`${origin}/login?${errParams.toString()}`)
    }
  }

  // Forward provider error if present, else default to auth_callback_failed
  const isConflict =
    (errorDescription &&
      (errorDescription.includes('linking domain') ||
        errorDescription.includes('Multiple accounts') ||
        errorDescription.includes('conflict'))) ||
    (errorParam && errorParam.includes('conflict'));

  const fallbackParams = new URLSearchParams({
    error: errorParam || 'auth_callback_failed',
    ...(errorDescription ? { error_description: errorDescription } : {}),
    ...(isConflict ? { conflict: 'true' } : {}),
  })
  return NextResponse.redirect(`${origin}/login?${fallbackParams.toString()}`)
}
