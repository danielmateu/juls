import type { Metadata, Viewport } from 'next'
import { Caveat, Fraunces, Plus_Jakarta_Sans } from 'next/font/google'
import { getSiteUrl } from '@/lib/config'
import { getServerLocale } from '@/lib/i18n/server'
import { JulsProviders } from '@/components/providers/juls-providers'
import './globals.css'

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
})

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  display: 'swap',
})

const caveat = Caveat({
  subsets: ['latin'],
  variable: '--font-caveat',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: 'Juls — Recuerdos en Familia',
    template: '%s · Juls',
  },
  description:
    'Un álbum familiar cozy y privado para guardar fotos, notas de voz, frases y cápsulas del tiempo.',
  manifest: '/manifest.webmanifest',
  openGraph: {
    type: 'website',
    siteName: 'Juls',
    title: 'Juls — Recuerdos en Familia',
    description:
      'Un álbum familiar cozy y privado para guardar fotos, notas de voz, frases y cápsulas del tiempo.',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Juls — Recuerdos en Familia',
    description:
      'Un álbum familiar cozy y privado para guardar fotos, notas de voz, frases y cápsulas del tiempo.',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Juls',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF6F0' },
    { media: '(prefers-color-scheme: dark)', color: '#1C1714' },
  ],
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getServerLocale()

  return (
    <html
      lang={locale}
      data-family-theme="polaroid-paper"
      data-reading-mode="default"
      data-season-mode="none"
      suppressHydrationWarning
      className={`${fraunces.variable} ${plusJakarta.variable} ${caveat.variable}`}
    >
      <body className="antialiased selection:bg-[var(--accent)]/20">
        <JulsProviders initialLocale={locale}>{children}</JulsProviders>
      </body>
    </html>
  )
}
