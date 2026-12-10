import { randomUUID } from "node:crypto";
import withSerwistInit from "@serwist/next";

// Changes every build, so "/" is precached again with each new version.
const revision = process.env.VERCEL_GIT_COMMIT_SHA || randomUUID();

const withSerwist = withSerwistInit({
  swSrc: "app/sw.js",
  swDest: "public/sw.js",
  // AppUpdatePrompt registers it, so it can ask before updating.
  register: false,
  additionalPrecacheEntries: [{ url: "/", revision }],
  // The ~2.6MB alarm .wav is left out: <audio> fetches it with Range
  // requests, which a precached 200 response doesn't serve reliably.
  exclude: [/\.wav$/, /\.map$/, /^manifest.*\.js$/],
  disable: process.env.NODE_ENV === "development",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  headers: async () => [
    {
      source: "/sw.js",
      headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
    },
  ],
};

export default withSerwist(nextConfig);
