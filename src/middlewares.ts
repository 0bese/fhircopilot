import { NextResponse, type NextRequest } from "next/server";
import { isValidSession } from "@/lib/session";

// This function can be marked `async` if using `await` inside
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip middleware for excluded paths
  if (
    pathname.startsWith("/launch") ||
    pathname.startsWith("/callback") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    console.log(`Middleware: Skipping for path: ${pathname}`);
    return NextResponse.next();
  }
  console.log(`Middleware: Processing path: ${pathname}`);

  const sessionValid = await isValidSession();
  console.log("session valid:", sessionValid);

  // If there is no valid session, redirect to the launch page
  if (!sessionValid) {
    return NextResponse.redirect(new URL("/launch", request.url));
  }

  // If the session is valid, continue to the requested page
  return NextResponse.next();
}

// Simplified matcher
export const config = {
  matcher: ["/((?!api|_next|favicon.ico|launch|callback).*)"],
};
