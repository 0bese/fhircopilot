import { NextResponse, type NextRequest } from "next/server";
import { isValidSession } from "@/lib/session";

export async function middleware(request: NextRequest) {
  if (!(await isValidSession())) {
    return NextResponse.redirect(new URL("/launch", request.url));
  }
  return NextResponse.next();
}

// Match all paths except for the ones that start with /api, /_next, /favicon.ico, /launch, /callback
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|launch|callback).*)"],
};
