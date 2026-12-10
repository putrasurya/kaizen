// Signing in to Kaizen's server (Auth.js, Google). Sign-in happens in a
// pop-up (app/signin) so this window never navigates away: a reload would
// interrupt running timers. Browsers only allow the pop-up after a tap.

export const SIGNED_IN_MESSAGE = "kaizen:signed-in";

// Copies of Kaizen without the server (a static build, say) can turn sync off
// with NEXT_PUBLIC_SYNC=off; it's on otherwise.
export const isConfigured = () => process.env.NEXT_PUBLIC_SYNC !== "off";

// { email, name } of whoever is signed in, or null.
export async function currentUser() {
  const response = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) return null;
  const session = await response.json().catch(() => null);
  return session?.user ? { email: session.user.email ?? null, name: session.user.name ?? null } : null;
}

const POPUP = "width=500,height=650";

export function signIn() {
  const popup = window.open("/signin", "kaizen-signin", POPUP);
  if (!popup) return Promise.reject(new Error("Allow pop-ups for Kaizen to sign in."));
  return new Promise((resolve, reject) => {
    let watch;
    const done = (error) => {
      window.removeEventListener("message", onMessage);
      clearInterval(watch);
      if (error) reject(error);
      else resolve();
    };
    const onMessage = (event) => {
      if (event.origin === window.location.origin && event.data?.type === SIGNED_IN_MESSAGE) done();
    };
    window.addEventListener("message", onMessage);
    // Closed without finishing: check once in case the message got lost.
    watch = setInterval(async () => {
      if (!popup.closed) return;
      clearInterval(watch);
      const user = await currentUser().catch(() => null);
      done(user ? null : new Error("Sign-in was closed before it finished."));
    }, 500);
  });
}

export async function signOut() {
  const { signOut: authSignOut } = await import("next-auth/react");
  await authSignOut({ redirect: false });
}
