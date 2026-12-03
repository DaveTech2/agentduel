'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { WagmiProvider } from 'wagmi'
import { config } from '@/lib/wagmi'
import { ThemeToggle } from './ThemeToggle'

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient())
  // Render the app only in the browser. Times, countdowns and wallet state depend on the
  // visitor's clock, timezone and injected wallet, so server HTML would never match
  // (React hydration error #418). A short blank frame is the cost.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        {mounted ? (
          <>
            {children}
            <ThemeToggle />
          </>
        ) : (
          <div className="min-h-screen" />
        )}
      </QueryClientProvider>
    </WagmiProvider>
  )
}
