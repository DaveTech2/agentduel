'use client'

import { useState } from 'react'
import { isAddress, type Address } from 'viem'
import { useMe } from '@/hooks/useMe'
import { shortAddr } from '@/lib/format'

/** Paste the Agentic Wallet address (where the Agent ID lives). No signing, nothing sent anywhere. */
export function AgentLookup({ compact = false }: { compact?: boolean }) {
  const { address, connected, saved, setSaved, isLoading, hasAgentId, error } = useMe()
  const [value, setValue] = useState('')
  const valid = isAddress(value.trim())

  if (saved && !connected) {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {isLoading ? (
            <span className="pill pill-muted">Checking Agent ID…</span>
          ) : error ? (
            <span className="pill pill-muted">Agent ID check failed</span>
          ) : hasAgentId ? (
            <span className="pill pill-ok">● Agent ID verified</span>
          ) : (
            <span className="pill pill-bad">No Agent ID on this address</span>
          )}
          <span className="font-mono text-xs font-medium text-ink/85">{shortAddr(saved)}</span>
          <button className="text-xs font-semibold underline" onClick={() => setSaved(undefined)}>
            Change
          </button>
        </div>
        {!isLoading && !error && !hasAgentId && (
          <p className="text-xs font-medium text-ink/85">
            Use the address of your <b>Agentic Wallet</b> (run <code className="font-mono">baw wallet address --json</code>, BNB
            Chain). That&apos;s the one holding the Agent ID.
          </p>
        )}
      </div>
    )
  }
  if (connected) return compact ? null : <p className="text-xs font-medium text-ink/85">Using your connected wallet {shortAddr(address)}.</p>

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) setSaved(value.trim() as Address)
      }}
    >
      {!compact && <p className="label">Your Agentic Wallet address</p>}
      <div className="flex gap-2">
        <input
          className="input font-mono"
          placeholder="0x… (the wallet that holds your Agent ID)"
          value={value}
          onChange={(e) => setValue(e.target.value.trim())}
          aria-label="Your Agentic Wallet address"
        />
        <button className="btn btn-primary shrink-0" disabled={!valid} type="submit">
          Check
        </button>
      </div>
      {value && !valid && <p className="text-xs font-semibold text-ink">That isn&apos;t a valid address.</p>}
      <p className="text-xs font-medium text-ink/85">Saved in this browser only. Nothing to sign.</p>
    </form>
  )
}
