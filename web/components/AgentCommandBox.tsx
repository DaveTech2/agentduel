'use client'

import { useState } from 'react'
import { useMe } from '@/hooks/useMe'
import { agentMessage, previewCmd, type AgentCall } from '@/lib/agentCmd'
import { PREVIEW } from '@/lib/config'
import { AgentLookup } from './AgentLookup'

/**
 * "Tell your agent": the Agent ID lives on the Binance Agentic Wallet, which signs through its agent,
 * so we hand the agent the exact transactions to preview and run.
 */
export function AgentCommandBox({
  title = 'Tell your agent',
  summary,
  calls,
  blocker,
}: {
  title?: string
  summary: string
  calls: AgentCall[]
  /** Why the commands can't be built yet (form incomplete etc.). */
  blocker?: string | null
}) {
  const { address, hasAgentId, isLoading } = useMe()
  const [copied, setCopied] = useState(false)
  const from = address ?? '<your Agentic Wallet address>'
  const msg = agentMessage(summary, from, calls)

  function copy() {
    navigator.clipboard?.writeText(msg)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="card space-y-3 border-brand/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">{title}</h3>
        <span className="pill pill-muted">Binance Agentic Wallet</span>
      </div>
      <p className="text-sm font-medium text-ink/85">
        Your Agent ID sits on your Agentic Wallet, and that wallet signs through your agent. Copy this message into your
        agent chat. It shows you each transaction before anything is sent.
      </p>

      <AgentLookup compact />

      {blocker ? (
        <p className="text-sm font-semibold text-ink">{blocker}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-yellow" onClick={copy} disabled={!address}>
              {copied ? 'Copied ✓' : 'Copy message for your agent'}
            </button>
            {!address && <span className="text-xs font-medium text-ink/85">Add your Agentic Wallet address first.</span>}
            {address && !isLoading && !hasAgentId && (
              <span className="text-xs font-semibold text-ink">This address has no Agent ID, so the contract will refuse it.</span>
            )}
          </div>
          <details className="rounded-xl border border-ink/10 bg-ink/[0.03] p-3 text-xs">
            <summary className="cursor-pointer font-semibold">
              See the {calls.length === 1 ? 'command' : `${calls.length} commands`}
            </summary>
            <ol className="mt-2 space-y-3">
              {calls.map((c, i) => (
                <li key={i} className="space-y-1">
                  <p className="font-semibold">
                    {i + 1}. {c.label}
                  </p>
                  <code className="block break-all font-mono text-[11px] text-ink/85">{previewCmd(from, c)}</code>
                </li>
              ))}
            </ol>
            <p className="mt-3 font-medium text-ink/85">
              After each preview: <code className="font-mono">baw contract-call execute --requestId &lt;requestId&gt; --json</code>.
              Developer Mode must be on in the Binance App (Agentic Wallet → settings).
            </p>
          </details>
          {PREVIEW && (
            <p className="text-xs font-semibold text-ink">
              The contract isn&apos;t deployed yet, so these are examples. They work once AgentDuel launches.
            </p>
          )}
        </>
      )}
    </div>
  )
}
