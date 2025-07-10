import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";

// This function can be marked `async` if using `await` inside
export async function middleware(request: NextRequest) {
  const session = await getSession();

  // If there is no session or the session is expired, redirect to the launch page
  if (!session || Date.now() >= session.expiresAt) {
    return NextResponse.redirect(new URL("/launch", request.url));
  }

  // If the session is valid, continue to the requested page
  return NextResponse.next();
}

// See "Matching Paths" below to learn more
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - launch (the launch page)
     * - callback (the oauth callback page)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|launch|callback).*)",
  ],
};
