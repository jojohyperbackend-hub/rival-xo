import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isLoggedIn =
    req.cookies.get("rival_session")?.value === "1" ||
    req.cookies.get("guest_session")?.value === "1";

  if ((pathname === "/game") && !isLoggedIn) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (pathname === "/login" && isLoggedIn) {
    return NextResponse.redirect(new URL("/game", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/game"],
};