"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";

// Opened in a pop-up by "Sign in with Google" (src/sync/session.js), so the
// main window never navigates away and running timers keep going. Goes
// straight on to Google; /signin/done tells the main window and closes.
export default function SignInPage() {
  const [error, setError] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("error")) {
      setError("Signing in didn't work. Close this window and try again.");
      return;
    }
    signIn("google", { callbackUrl: "/signin/done" });
  }, []);

  return (
    <main style={{ margin: "auto", padding: 24, textAlign: "center" }}>
      <p>{error ?? "Opening Google sign-in…"}</p>
    </main>
  );
}
