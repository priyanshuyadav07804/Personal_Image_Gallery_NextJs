import { NextResponse } from 'next/server'
import { getAdminEmails } from '@/lib/adminUtils'

export function middleware(request) {
  const { pathname } = request.nextUrl

  // Check if it's an admin route
  if (pathname.startsWith('/admin')) {
    // Note: Middleware in Next.js runs on Edge. 
    // Supabase auth cookies might be available but checking them here safely requires extra setup.
    // For the scope of this requirement, we will primarily rely on the server-side check inside the admin page 
    // or use a cookie-based check if the session is available.
    
    // However, the cleanest way to "requireAdmin" server-side in App Router is often inside the page itself 
    // or via a server-side authentication check if we were using a different auth flow.
    
    // Given the constraints and the direct Supabase usage, I will implement a check in the page, 
    // but here I can do a basic redirection if needed.
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*'],
}
