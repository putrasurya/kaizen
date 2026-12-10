"use client";

import { useEffect } from "react";
import { ConfigProvider, theme } from "antd";
import App from "./App";
import { StoreProvider } from "./redux/store";
import AppUpdatePrompt from "./components/AppUpdatePrompt";
import { getAlarm } from "./utilities/buzz";

// Modal.confirm() (used by TimerItem's delete/reset confirmations) is a static
// method that renders into its own root outside the component tree, so it
// doesn't inherit the <ConfigProvider> below — it needs the dark theme set here
// too, or its dialog renders with antd's light-theme default.
ConfigProvider.config({ theme: { algorithm: theme.darkAlgorithm } });

// The whole app runs in the browser: the store reads localStorage when it
// loads, and timers keep ticking on this device. app/page.jsx loads this
// module with ssr: false.
export default function ClientApp() {
  useEffect(() => {
    // Created up front (on <body>, outside React's root) so the sound is loaded
    // before the first timer finishes.
    getAlarm();
  }, []);

  return (
    <ConfigProvider theme={{ algorithm: theme.darkAlgorithm }}>
      <StoreProvider>
        <App />
      </StoreProvider>
      <AppUpdatePrompt />
    </ConfigProvider>
  );
}
