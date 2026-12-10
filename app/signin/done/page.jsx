"use client";

import { useEffect } from "react";
import { SIGNED_IN_MESSAGE } from "../../../src/sync/session";

// Where Google sign-in ends up. In the pop-up: tell the app and close. Opened
// any other way (no pop-up): go to the app.
export default function SignedInPage() {
  useEffect(() => {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage({ type: SIGNED_IN_MESSAGE }, window.location.origin);
      window.close();
    } else {
      window.location.replace("/");
    }
  }, []);

  return (
    <main style={{ margin: "auto", padding: 24, textAlign: "center" }}>
      <p>Signed in. You can close this window.</p>
    </main>
  );
}
