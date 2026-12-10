"use client";

import dynamic from "next/dynamic";

// Browser only: the store reads localStorage as soon as it loads.
const ClientApp = dynamic(() => import("../src/ClientApp"), { ssr: false });

export default function Page() {
  return <ClientApp />;
}
