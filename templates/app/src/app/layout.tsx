import "./globals.css";

import { readPreferences } from "@omerdlw/base-framework/persist";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { appPreferences } from "./preferences";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Base App",
  description: "A new app on Base Framework",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const preferences = readPreferences(
    appPreferences,
    (await cookies()).get(appPreferences.key)?.value,
  );
  return (
    <html className="dark" lang="en">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        <Providers preferences={preferences}>{children}</Providers>
      </body>
    </html>
  );
}
