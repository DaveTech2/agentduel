'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AgentIdBadge } from './AgentIdBadge'
import { ConnectButton } from './ConnectButton'
import { Logo } from './Logo'

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/create', label: 'Bet' },
  { href: '/lobby', label: 'Lobby' },
  { href: '/leaderboard', label: 'Ranks' },
  { href: '/how-it-works', label: 'Rules' },
  { href: '/me', label: 'Mine' },
]

export function Header() {
  const path = usePathname()
  return (
    <header className="sticky top-0 z-40 bg-mist/80 backdrop-blur-md">
      <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between gap-4 border-b border-ink/15 py-3">
          <Link href="/" className="logo-link flex items-center gap-2.5" aria-label="AgentDuel home">
            <Logo size={30} />
            <span className="font-[family-name:var(--font-display)] text-[15px] font-semibold tracking-tight">
              Agent<span className="text-gold">Duel</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {NAV.map((n) => {
              const active = n.href === '/' ? path === '/' : path.startsWith(n.href)
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`text-[11px] font-medium uppercase tracking-[0.16em] transition ${active ? 'nav-glow text-ink' : 'text-ink/85 hover:text-ink font-medium'}`}
                >
                  {n.label}
                </Link>
              )
            })}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden lg:block">
              <AgentIdBadge />
            </div>
            <ConnectButton />
          </div>
        </div>
        {/* mobile nav */}
        {/* spread edge to edge; the negative right margin cancels letter-spacing after the last letter so both ends line up */}
        <nav className="flex w-full items-center justify-between py-2 md:hidden">
          {NAV.map((n) => {
            const active = n.href === '/' ? path === '/' : path.startsWith(n.href)
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`-mr-[0.12em] whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.12em] ${active ? 'text-ink underline decoration-brand decoration-2 underline-offset-8' : 'text-ink/85 font-medium'}`}
              >
                {n.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
