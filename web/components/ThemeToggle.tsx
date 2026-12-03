'use client'

import { useEffect, useState } from 'react'

type Mode = 'light' | 'dark'

export function ThemeToggle() {
  const [mode, setMode] = useState<Mode | null>(null)

  useEffect(() => {
    const dark = document.documentElement.classList.contains('dark')
    setMode(dark ? 'dark' : 'light')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0e11' : '#f3f3f1')
  }, [])

  function toggle() {
    const next: Mode = mode === 'dark' ? 'light' : 'dark'
    document.documentElement.classList.toggle('dark', next === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0b0e11' : '#f3f3f1')
    try {
      localStorage.setItem('ad-theme', next)
    } catch {
      /* storage unavailable (some in-app browsers) — still toggles for this visit */
    }
    setMode(next)
  }

  return (
    <button
      onClick={toggle}
      aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={mode === 'dark' ? 'Light theme' : 'Dark theme'}
      className="fixed bottom-5 right-5 z-50 grid h-11 w-11 place-items-center rounded-full border border-ink/15 bg-panel text-ink/80 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)] transition hover:border-brand hover:text-ink sm:bottom-6 sm:right-6"
    >
      {mode === 'dark' ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      )}
    </button>
  )
}
