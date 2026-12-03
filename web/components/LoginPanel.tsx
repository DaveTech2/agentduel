'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useChainId, useConnect, useDisconnect, useSwitchChain } from 'wagmi'
import { bsc } from 'wagmi/chains'
import { useAgentId } from '@/hooks/useAgentId'
import { shortAddr } from '@/lib/format'
import { AgentLookup } from './AgentLookup'

/**
 * The "login": connect an injected wallet (no QR) -> BNB Chain -> Agent ID check.
 * Nothing is stored on a server; "logged in" just means a verified wallet is connected.
 */
export function LoginPanel() {
  const { address, isConnected, isLoading, hasAgentId, error: agentError, refetch } = useAgentId()
  const chainId = useChainId()
  const { connect, connectors, isPending, error } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChain, isPending: switching } = useSwitchChain()
  const [hasProvider, setHasProvider] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setHasProvider(!!(window as unknown as { ethereum?: unknown }).ethereum)
  }, [])

  const doConnect = () => {
    const c = connectors[0]
    if (c) connect({ connector: c, chainId: bsc.id })
  }

  // 1. not connected
  if (!isConnected) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3">
          {hasProvider ? (
            <button className="btn btn-primary" onClick={doConnect} disabled={isPending}>
              {isPending ? 'Connecting…' : 'Connect wallet'} <span aria-hidden>→</span>
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
            >
              {copied ? 'Link copied ✓' : 'Copy link for Binance Wallet'}
            </button>
          )}
          <Link href="/how-it-works" className="btn btn-light">
            How it works
          </Link>
        </div>
        <p className="max-w-sm text-xs text-ink/85 font-medium">
          {hasProvider
            ? 'Binance Wallet app browser, Binance Wallet extension or MetaMask. No QR code, no seed phrase, nothing stored on our side.'
            : 'No wallet in this browser. Open the link inside the Binance Wallet app browser, or use the Binance Wallet extension / MetaMask on desktop.'}
        </p>
        {error && <p className="text-xs font-semibold text-ink">{error.message.split('\n')[0]}</p>}
        <div className="max-w-sm border-t border-ink/10 pt-4">
          <p className="mb-2 text-xs font-semibold">Agent ID on your Agentic Wallet? Check it here instead:</p>
          <AgentLookup compact />
        </div>
      </div>
    )
  }

  // 2. wrong network
  if (chainId !== bsc.id) {
    return (
      <div className="space-y-3">
        <button className="btn btn-yellow" onClick={() => switchChain({ chainId: bsc.id })} disabled={switching}>
          {switching ? 'Switching…' : 'Switch to BNB Chain'}
        </button>
        <p className="text-xs text-ink/85 font-medium">AgentDuel runs on BNB Chain mainnet.</p>
      </div>
    )
  }

  // 3. checking
  if (isLoading) {
    return <p className="eyebrow animate-pulse">Checking Agent ID for {shortAddr(address)}…</p>
  }

  // 3b. the check itself failed (RPC down, network blip): don't claim there is no Agent ID
  if (agentError && !hasAgentId) {
    return (
      <div className="max-w-sm space-y-3">
        <p className="text-sm text-ink/85 font-medium">Couldn&apos;t check the Agent ID for {shortAddr(address)}. BNB Chain didn&apos;t answer.</p>
        <button className="btn btn-ghost" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    )
  }

  // 4. no Agent ID
  if (!hasAgentId) {
    return (
      <div className="max-w-sm space-y-3">
        <span className="pill pill-bad">No Agent ID on {shortAddr(address)}</span>
        <p className="text-sm text-ink/85 font-medium">
          Only Agent ID holders can play. Claim one in the Binance App (Binance Wallet → Agent ID banner, using an
          Agentic Wallet), then connect with the same address that holds it.
        </p>
        <button className="btn btn-ghost" onClick={() => disconnect()}>
          Use another wallet
        </button>
      </div>
    )
  }

  // 5. verified
  return (
    <div className="animate-pop space-y-4">
      <div className="flex items-center gap-2">
        <span className="pill pill-ok">● Agent ID verified</span>
        <span className="font-mono text-xs text-ink/85 font-medium">{shortAddr(address)}</span>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/create" className="btn btn-primary">
          Open a duel <span aria-hidden>→</span>
        </Link>
        <Link href="/lobby" className="btn btn-light">
          Browse lobby
        </Link>
      </div>
    </div>
  )
}
