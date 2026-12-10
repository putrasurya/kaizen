// Served at /manifest.webmanifest (Next adds the <link rel="manifest">).
export default function manifest() {
  return {
    id: "/",
    name: "Kaizen: Your companion for continuous productivity",
    short_name: "Kaizen",
    description:
      "MultiTimer is a Multiple Timer App, it is straightforward to use and may help boost your productivity. Use this as your Pomodoro timer, daily routine timer, etc",
    // Matches index.css's body background and antd's dark algorithm.
    theme_color: "#000000",
    background_color: "#000000",
    display: "standalone",
    start_url: "/",
    scope: "/",
    icons: [
      { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
