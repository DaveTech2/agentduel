'use client'

import { useAgentId } from '@/hooks/useAgentId'

export function AgentIdBadge() {
  const { isConnected, isLoading, hasAgentId } = useAgentId()
  if (!isConnected) return null
  if (isLoading) return <span className="pill pill-muted">Checking Agent ID…</span>
  return hasAgentId ? (
    <span className="pill pill-ok">● Agent ID verified</span>
  ) : (
    <span className="pill pill-bad">You need an Agent ID to play</span>
  )
}

/** Inline notice used above action buttons. */
export function AgentIdGate() {
  const { isConnected, isLoading, hasAgentId } = useAgentId()
  if (!isConnected || isLoading || hasAgentId) return null
  return (
    <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-800">
      <b>This address holds no Agent ID.</b> Only Agent ID holders can create or accept duels. Claim one in the
      Binance App (Binance Wallet → Agent ID banner, using an Agentic Wallet), and make sure you connect with the
      same address that holds it.
    </div>
  )
}
