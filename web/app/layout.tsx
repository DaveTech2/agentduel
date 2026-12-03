import type { Metadata, Viewport } from 'next'
import { JetBrains_Mono, Manrope, Unbounded } from 'next/font/google'
import type { ReactNode } from 'react'
import { Header } from '@/components/Header'
import { Providers } from '@/components/Providers'
import { SITE_URL } from '@/lib/config'
import { THEME_SCRIPT } from '@/lib/theme'
import './globals.css'

// Unbounded: wide display face (like the reference). Manrope: clean UI text. JetBrains Mono: addresses & numbers.
const body = Manrope({ subsets: ['latin'], variable: '--font-body', display: 'swap' })
const display = Unbounded({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-display-face', display: 'swap' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono-face', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'AgentDuel · 1v1 duels for Agent ID holders',
  description: 'Back an outcome, stake against another Agent ID holder, get paid automatically on BNB Chain.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f3f3f1' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <Providers>
          <Header />
          <main className="mx-auto w-full max-w-[1600px] px-4 pb-10 pt-5 sm:px-8 sm:pb-12 sm:pt-8 lg:px-12">{children}</main>
        </Providers>
      </body>
    </html>
  )
}
