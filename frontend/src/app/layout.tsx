import { SerwistProvider } from "@serwist/turbopack/react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/features/auth/hooks/useAuth";
import { PowerSyncProvider } from "@/lib/powersync/PowerSyncProvider";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import "./globals.css";

const THEME_INIT_SCRIPT = `
try {
  var t = localStorage.getItem('grn.theme') || 'system';
  var d = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', d);
} catch (e) {}
`;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Registro de Ganado",
  description:
    "Sistema para el registro y control del hato, disponible incluso sin conexión.",
  applicationName: "Registro de Ganado",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Registro de Ganado",
  },
};

export const viewport: Viewport = {
  themeColor: "#059669",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-419"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <SerwistProvider swUrl="/serwist/sw.js" cacheOnNavigation>
          <ThemeProvider>
            <AuthProvider>
              <LanguageProvider initialLocale="es-419">
                <PowerSyncProvider>{children}</PowerSyncProvider>
              </LanguageProvider>
            </AuthProvider>
          </ThemeProvider>
        </SerwistProvider>
      </body>
    </html>
  );
}
