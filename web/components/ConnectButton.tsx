'use client'

import { useEffect, useState } from 'react'
import { useAccount, useChainId, useConnect, useDisconnect, useSwitchChain } from 'wagmi'
import { bsc } from 'wagmi/chains'
import { shortAddr } from '@/lib/format'

/** Injected wallets only. No QR code, no pairing code. */
export function ConnectButton() {
  const { address, isConnected } = useAccount()
  const chainId = useChainId()
  const { connect, connectors, isPending, error, reset } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChain, isPending: switching } = useSwitchChain()
  const [hasProvider, setHasProvider] = useState(true)
  const [showHelp, setShowHelp] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setHasProvider(typeof window !== 'undefined' && !!(window as unknown as { ethereum?: unknown }).ethereum)
  }, [])

  if (isConnected && address) {
    if (chainId !== bsc.id) {
      return (
        <button className="btn btn-warn" onClick={() => switchChain({ chainId: bsc.id })} disabled={switching}>
          {switching ? 'Switching…' : 'Switch to BNB Chain'}
        </button>
      )
    }
    return (
      <button className="btn btn-ghost font-mono" onClick={() => disconnect()} title="Disconnect">
        {shortAddr(address)}
      </button>
    )
  }

  return (
    <div className="relative">
      <button
        className="btn btn-primary"
        disabled={isPending}
        onClick={() => {
          if (!hasProvider) return setShowHelp((v) => !v)
          const c = connectors[0]
          if (c) connect({ connector: c, chainId: bsc.id })
        }}
      >
        {isPending ? 'Connecting…' : 'Connect wallet'}
      </button>
      {(showHelp || error) && (
        <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-ink/10 bg-panel p-4 pr-9 text-sm shadow-xl">
          <button
            className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full text-ink/85 hover:text-ink font-medium"
            aria-label="Close"
            onClick={() => {
              setShowHelp(false)
              reset()
            }}
          >
            ×
          </button>
          {error ? (
            <p className="font-semibold text-ink">{error.message.split('\n')[0]}</p>
          ) : (
            <>
              <p className="font-semibold">No wallet found in this browser</p>
              <p className="mt-2 text-ink/85 font-medium">
                Open this page inside the <b>Binance Wallet app browser</b> (Discover → paste the link), or use the
                Binance Wallet extension or MetaMask on desktop.
              </p>
              <button
                className="btn btn-ghost mt-3 w-full"
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              >
                {copied ? 'Link copied ✓' : 'Copy page link'}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
