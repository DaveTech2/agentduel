'use client'

import { useAgentId } from '@/hooks/useAgentId'

export function AgentIdBadge() {
  const { isConnected, isLoading, hasAgentId, error } = useAgentId()
  if (!isConnected) return null
  if (isLoading) return <span className="pill pill-muted">Checking Agent ID…</span>
  if (error && !hasAgentId) return <span className="pill pill-muted">Agent ID check failed</span>
  return hasAgentId ? (
    <span className="pill pill-ok">● Agent ID verified</span>
  ) : (
    <span className="pill pill-bad">You need an Agent ID to play</span>
  )
}

/** Inline notice used above action buttons. */
export function AgentIdGate() {
  const { isConnected, isLoading, hasAgentId, error } = useAgentId()
  if (!isConnected || isLoading || hasAgentId || error) return null
  return (
    <div className="rounded-xl border border-ink/20 bg-ink/[0.04] p-4 text-sm text-ink">
      <b>This address holds no Agent ID.</b> Only Agent ID holders can create or accept duels. Claim one in the
      Binance App (Binance Wallet → Agent ID banner, using an Agentic Wallet), and make sure you connect with the
      same address that holds it.
    </div>
  )
}
