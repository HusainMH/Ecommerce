import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Keeps the Supabase sign-in session fresh on every page request, and sends signed-out visitors
 * from the budget pages to /login. (Pages and Server Actions still check the user themselves.)
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Refreshes an expired session token if needed. Don't put code between createServerClient and this call.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  const needsSignIn =
    (pathname.startsWith("/budget") && !pathname.startsWith("/budget/ads")) || pathname.startsWith("/advertise");
  if (!signedIn && needsSignIn) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  if (signedIn && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/budget";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Every page except static files, images and the favicon.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|theme/|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)"],
};
