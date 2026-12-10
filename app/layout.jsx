import Script from "next/script";
import "antd/dist/reset.css";
import "../src/utilities.css";
import "../src/index.css";

export const metadata = {
  title: "Kaizen: Your companion for continuous productivity.",
  description:
    "MultiTimer is a Multiple Timer App, it is straightforward to use and may help boost your productivity. Use this as your Pomodoro timer, daily routine timer, etc",
  icons: { icon: "/favicon.ico", apple: "/apple-touch-icon-180x180.png" },
  appleWebApp: { capable: true, title: "Kaizen", statusBarStyle: "black-translucent" },
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

const GA_ID = "G-K4BVDRBHQ2";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <noscript>You need to enable JavaScript to run this app.</noscript>
        <div id="root">{children}</div>
        {/* Google Analytics, only on the multitimer.online domain (as before). */}
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
        <Script id="gtag" strategy="afterInteractive">
          {`if (document.location.hostname.indexOf("multitimer.online") != -1) {
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${GA_ID}');
}`}
        </Script>
      </body>
    </html>
  );
}
