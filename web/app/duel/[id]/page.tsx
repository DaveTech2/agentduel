'use client'

import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { formatUnits, isAddress, zeroAddress, type Address } from 'viem'
import { bsc } from 'viem/chains'
import { useAccount, usePublicClient, useWriteContract } from 'wagmi'
import { AgentCommandBox } from '@/components/AgentCommandBox'
import { AgentIdGate } from '@/components/AgentIdBadge'
import { PriceTicker } from '@/components/PriceTicker'
import { StatusBadge } from '@/components/StatusBadge'
import { TermsModal } from '@/components/TermsModal'
import { useAgentId } from '@/hooks/useAgentId'
import { useMe } from '@/hooks/useMe'
import { useDuel, usePayoutTx, useResult } from '@/hooks/useDuels'
import { useNow } from '@/hooks/useNow'
import { STEP_LABEL, useStakeTx } from '@/hooks/useStakeTx'
import { agentDuelAbi } from '@/lib/abi'
import { acceptData, cancelCall, withStake } from '@/lib/agentCmd'
import { outcomeLabel, useEventLookup } from '@/lib/catalog'
import { addressUrl, DUEL_ADDRESS, PREVIEW, STALE_AFTER_SEC, txUrl } from '@/lib/config'
import { isOpenSeat, isPriceDuel, RESULT_NEITHER, viewStatus, winnerOf, winningPick } from '@/lib/duel'
import { errMsg, fmtAmount, fmtCountdown, fmtDate, shortAddr } from '@/lib/format'
import { SHORT_WARNING } from '@/lib/terms'
import { tokenByAddress } from '@/lib/tokens'

function parseId(raw: string | undefined): bigint | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined
  return BigInt(raw)
}

export default function DuelPageWrapper() {
  return (
    <Suspense fallback={<p className="text-ink/85 font-medium">Loading duel…</p>}>
      <DuelPage />
    </Suspense>
  )
}

function DuelPage() {
  const params = useParams<{ id: string }>()
  const search = useSearchParams()
  const id = parseId(params?.id)
  const now = useNow(1000)
  const nowSec = Math.floor(now / 1000)

  const { duel, updatedAt, isLoading, error, refetch } = useDuel(id)
  const lookup = useEventLookup()
  const event = lookup.byEventId(duel?.eventId)
  const status = duel ? viewStatus(duel, nowSec) : undefined
  const result = useResult(duel?.eventId, status === 'live')
  const settled = status === 'paid' || status === 'refunded'
  const payout = usePayoutTx(id, settled, () => void refetch())

  const { isConnected, hasAgentId } = useAgentId()
  const { address } = useMe()
  const tx = useStakeTx()
  const [pick2, setPick2] = useState<number | null>(null)
  const [showTerms, setShowTerms] = useState(false)
  const [copied, setCopied] = useState(false)
  const [shareUrl, setShareUrl] = useState('')

  useEffect(() => setShareUrl(window.location.origin + `/duel/${params?.id}`), [params?.id])

  // Two-outcome events: the other side is chosen automatically.
  const remaining = event?.outcomes.filter((o) => o.code !== duel?.pick1) ?? []
  useEffect(() => {
    if (remaining.length === 1 && pick2 === null) setPick2(remaining[0].code)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining.length, remaining[0]?.code, pick2])

  if (id === undefined) return <NotFound text="That duel link isn't valid." />
  if (isLoading) return <p className="text-ink/85 font-medium">Loading duel #{id.toString()}…</p>
  if (error) return <NotFound text={`Couldn't load the duel: ${errMsg(error)}`} />
  if (!duel || !status) return <NotFound text={`Duel #${id.toString()} doesn't exist yet.`} />

  const t = tokenByAddress(duel.token)
  const dec = t?.decimals ?? 18
  const stakeStr = `${fmtAmount(duel.stake, dec)} ${t?.symbol ?? ''}`
  const potStr = `${fmtAmount(duel.stake * 2n, dec)} ${t?.symbol ?? ''}`
  const me = address?.toLowerCase()
  const isP1 = me === duel.p1.toLowerCase()
  const isP2 = me === duel.p2.toLowerCase()
  const reservedFor = !isOpenSeat(duel) && status === 'waiting' ? duel.opponent : null
  const isReservedMe = !!reservedFor && me === reservedFor.toLowerCase()
  const canAcceptHere = status === 'waiting' && !isP1 && (!reservedFor || isReservedMe)
  const winner: Address | null = (payout && 'winner' in payout && payout.winner) || winnerOf(duel, result)
  const price = isPriceDuel(duel)
  // Live price: the duel's own feed, or (preview / older catalog) the event's.
  const feed: Address | undefined = price
    ? duel.feed
    : event?.price && isAddress(event.price.feed)
      ? (event.price.feed as Address)
      : undefined
  const target = price ? Number(formatUnits(duel.threshold < 0n ? 0n : duel.threshold, 8)) : Number(event?.price?.threshold ?? 0)
  const symbol = t?.symbol ?? 'tokens'
  const acceptCalls =
    pick2 !== null ? withStake(duel.token, duel.stake, symbol, acceptData(duel.id, pick2), `Accept duel #${duel.id}: back "${outcomeLabel(event, pick2)}" with ${stakeStr}`) : []

  async function accept() {
    setShowTerms(false)
    if (pick2 === null || !duel) return
    const receipt = await tx.run(duel.token, duel.stake, () =>
      tx.writeContractAsync({
        address: DUEL_ADDRESS!,
        abi: agentDuelAbi,
        functionName: 'acceptDuel',
        args: [duel.id, pick2],
        value: t?.native ? duel.stake : undefined,
        chainId: bsc.id,
      }),
    )
    if (receipt) await refetch()
  }

  function share() {
    navigator.clipboard?.writeText(shareUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const xText = encodeURIComponent(
    `I opened a duel on AgentDuel: ${event?.name ?? 'a real event'}. I back "${outcomeLabel(event, duel.pick1)}" for ${stakeStr}. Take the other side 👇\n${shareUrl}\n${SHORT_WARNING}`,
  )

  return (
    <div className="space-y-4">
      {search.get('created') && status === 'waiting' && (
        <div className="animate-pop rounded-2xl border border-ink/20 bg-ink/[0.04] p-4 text-sm">
          <b>Duel created.</b> Share the link below. When someone accepts, you&apos;ll be paid automatically if you
          win. No more clicks needed.
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink/85 font-medium">Duel #{duel.id.toString()}</p>
          <h1 className="display mt-1.5 text-2xl leading-tight sm:text-3xl">{event?.name ?? 'Unknown event'}</h1>
          <p className="mt-1 text-sm text-ink/85 font-medium">
            {fmtDate(duel.eventStart * 1000)}
            {event && ` · Result source: ${event.source}`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <StatusBadge status={status} />
          {!settled && (
            <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-ink/85 font-medium">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />
              Live · updated {Math.max(0, Math.round((now - updatedAt) / 1000))}s ago
            </span>
          )}
        </div>
      </div>

      {/* Payout hero: the demo moment */}
      {status === 'paid' && (
        <div className="animate-pop overflow-hidden rounded-2xl border border-ink/20 bg-gradient-to-br from-brand/20 via-brand/5 to-transparent p-5 text-center">
          <p className="text-sm uppercase tracking-widest text-ink/85 font-medium">Paid automatically</p>
          <p className="display mt-2 text-3xl">{payout && 'amount' in payout && payout.amount ? `${fmtAmount(payout.amount, dec)} ${t?.symbol}` : potStr}</p>
          <p className="mt-2 text-ink/80">
            to <span className="font-mono">{winner ? shortAddr(winner) : 'the winner'}</span>
            {winner && me === winner.toLowerCase() && <span className="ml-2 pill pill-ok">That&apos;s you 🎉</span>}
          </p>
          <p className="mt-1 text-sm text-ink/85 font-medium">
            Result: <b>{outcomeLabel(event, winningPick(duel, result))}</b>
            {event && <> · {event.source}</>}
          </p>
          <PayoutLink hash={payout?.hash} />
        </div>
      )}
      {status === 'refunded' && (
        <div className="animate-pop rounded-2xl border border-ink/10 bg-ink/5 p-6 text-center">
          <p className="text-2xl font-black">Both players refunded</p>
          <p className="mt-1 text-sm text-ink/85 font-medium">
            {result === RESULT_NEITHER ? 'The result was neither pick (e.g. a draw).' : 'No result was posted in time, or the duel expired.'}{' '}
            Each player got {stakeStr} back.
          </p>
          <PayoutLink hash={payout?.hash} />
        </div>
      )}

      {status === 'expired' && (
        <div className="rounded-2xl border border-ink/10 bg-ink/5 p-5 text-center">
          <p className="text-lg font-bold">Nobody took this duel in time</p>
          <p className="mt-1 text-sm text-ink/85 font-medium">
            The creator&apos;s {stakeStr} is still in the contract. Anyone can send it back to them below.
          </p>
          <CancelAction duelId={duel.id} label="Return the stake to the creator" onDone={refetch} />
          <div className="mt-4 text-left">
            <AgentCommandBox
              title="Or send it with your agent"
              summary={`Return the stake of expired AgentDuel duel #${duel.id} to its creator.`}
              calls={[cancelCall(duel.id)]}
            />
          </div>
        </div>
      )}
      {status === 'cancelled' && (
        <div className="rounded-2xl border border-ink/10 bg-ink/5 p-5 text-center">
          <p className="text-lg font-bold">Duel cancelled</p>
          <p className="mt-1 text-sm text-ink/85 font-medium">Nobody accepted it. The creator got their {stakeStr} back.</p>
        </div>
      )}

      {/* VS board */}
      <div className="grid items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <PlayerCard
          side="gold"
          title="Player 1"
          addr={duel.p1}
          pick={outcomeLabel(event, duel.pick1)}
          stake={stakeStr}
          you={isP1}
          won={!!winner && winner.toLowerCase() === duel.p1.toLowerCase()}
        />
        <div className="grid place-items-center text-2xl font-black text-ink/30">VS</div>
        {duel.p2 === zeroAddress ? (
          <div className="card flex flex-col justify-center border-dashed text-center">
            <p className="text-sm text-ink/85 font-medium">{reservedFor ? `Reserved for ${shortAddr(reservedFor)}` : 'Open seat'}</p>
            <p className="mt-1 text-lg font-bold text-ink">
              {remaining.length === 1 ? remaining[0].label : 'Any other outcome'}
            </p>
            <p className="mt-1 text-sm text-ink/85 font-medium">
              {status === 'waiting' ? `Stake ${stakeStr} to take this side` : 'Nobody took this side'}
            </p>
          </div>
        ) : (
          <PlayerCard
            side="white"
            title="Player 2"
            addr={duel.p2}
            pick={outcomeLabel(event, duel.pick2)}
            stake={stakeStr}
            you={isP2}
            won={!!winner && winner.toLowerCase() === duel.p2.toLowerCase()}
          />
        )}
      </div>

      {feed && target > 0 && !settled && status !== 'cancelled' && <PriceTicker feed={feed} threshold={target} />}

      {/* Timing */}
      <div className="card grid gap-3 text-sm sm:grid-cols-3">
        <Info label="Pot" value={potStr} />
        <Info
          label={status === 'waiting' ? 'Accepting closes in' : 'Accepting closed'}
          value={status === 'waiting' ? fmtCountdown(duel.acceptDeadline * 1000, now) : fmtDate(duel.acceptDeadline * 1000)}
        />
        <Info
          label={nowSec < duel.eventStart ? 'Event starts in' : 'Event started'}
          value={nowSec < duel.eventStart ? fmtCountdown(duel.eventStart * 1000, now) : fmtDate(duel.eventStart * 1000)}
        />
      </div>

      {status === 'live' && (
        <div className="card text-sm text-ink/85 font-medium">
          <p>
            <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-brand" />
            Both stakes are locked. Once the result is in, the winner is paid automatically. This page updates by
            itself.
          </p>
          {price && <p className="mt-2">This is a price duel: it settles from the Chainlink price at the deadline, not from the Results Poster.</p>}
          <SettleActions
            duelId={duel.id}
            resultPosted={!price && !!result}
            staleReady={nowSec > duel.eventStart + STALE_AFTER_SEC && (price || !result)}
            onDone={refetch}
          />
        </div>
      )}

      {/* Accept */}
      {status === 'waiting' && !isP1 && (
        <div className="card space-y-4">
          <h2 className="text-lg font-bold">Take the other side</h2>
          {reservedFor && !isReservedMe && isConnected && (
            <p className="text-sm font-semibold text-ink">This duel is reserved for {shortAddr(reservedFor)}. Connect with that address to accept.</p>
          )}
          {remaining.length > 1 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {remaining.map((o) => (
                <button key={o.code} className={`chip ${pick2 === o.code ? 'chip-on' : ''}`} onClick={() => setPick2(o.code)}>
                  {o.label}
                </button>
              ))}
            </div>
          )}
          <AgentCommandBox
            summary={`Accept AgentDuel duel #${duel.id} on "${event?.name ?? 'this event'}": I back "${outcomeLabel(event, pick2 ?? undefined)}" with ${stakeStr}.`}
            calls={acceptCalls}
            blocker={
              reservedFor && !isReservedMe
                ? `Only ${shortAddr(reservedFor)} can accept this duel.`
                : pick2 === null
                  ? 'Pick your side above to get the commands.'
                  : null
            }
          />
          <p className="label pt-2">Or with a connected wallet that holds the Agent ID</p>
          <AgentIdGate />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              className="btn btn-primary"
              disabled={PREVIEW || !isConnected || !hasAgentId || !canAcceptHere || pick2 === null || tx.busy}
              onClick={() => setShowTerms(true)}
            >
              {PREVIEW ? 'Staking opens at launch' : !isConnected ? 'Connect wallet to accept' : `Accept for ${stakeStr}`}
            </button>
            {tx.busy && <span className="text-sm text-ink">{STEP_LABEL[tx.step]}</span>}
            {tx.error && <span className="text-sm font-semibold text-ink">{tx.error}</span>}
          </div>
        </div>
      )}

      {status === 'waiting' && isP1 && (
        <div className="card flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink/85 font-medium">Changed your mind? While nobody has accepted, you can cancel and get your {stakeStr} back.</p>
          <CancelAction duelId={duel.id} label="Cancel duel" onDone={refetch} />
        </div>
      )}
      {status === 'waiting' && isP1 && (
        <AgentCommandBox
          title="Cancel with your agent"
          summary={`Cancel my AgentDuel duel #${duel.id} and send my ${stakeStr} back to me.`}
          calls={[cancelCall(duel.id)]}
        />
      )}

      {(status === 'waiting' || isP1) && (
        <div className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="label">Share this duel</p>
            <p className="truncate font-mono text-sm text-ink/85 font-medium">{shareUrl}</p>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-ghost" onClick={share}>
              {copied ? 'Copied ✓' : 'Copy link'}
            </button>
            <a className="btn btn-ghost" target="_blank" rel="noreferrer" href={`https://x.com/intent/post?text=${xText}`}>
              Post on X
            </a>
          </div>
        </div>
      )}

      <p className="text-xs text-ink/85 font-medium">
        Contract:{' '}
        {DUEL_ADDRESS ? (
          <a className="underline" href={addressUrl(DUEL_ADDRESS)} target="_blank" rel="noreferrer">
            {shortAddr(DUEL_ADDRESS)} on BscScan
          </a>
        ) : (
          'not deployed yet'
        )}{' '}
        · <Link href="/how-it-works" className="underline">How payouts work</Link>
      </p>

      <TermsModal
        open={showTerms}
        onCancel={() => setShowTerms(false)}
        onConfirm={accept}
        summary={
          <div className="space-y-1">
            <p className="font-semibold">{event?.name}</p>
            <p>
              You back <b className="text-ink">{outcomeLabel(event, pick2 ?? undefined)}</b> against{' '}
              <span className="font-mono">{shortAddr(duel.p1)}</span> with <b>{stakeStr}</b>. If you win you receive{' '}
              {potStr}.
            </p>
          </div>
        }
      />
    </div>
  )
}

function PlayerCard(props: { side: 'gold' | 'white'; title: string; addr: Address; pick: string; stake: string; you: boolean; won: boolean }) {
  const c = props.side === 'gold' ? 'text-gold border-brand/30' : 'text-ink border-ink/30'
  return (
    <div className={`card ${props.won ? 'border-ink bg-ink/[0.04]' : c.split(' ')[1]}`}>
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-wide text-ink/85 font-medium">{props.title}</p>
        <div className="flex gap-1">
          {props.you && <span className="pill pill-muted">You</span>}
          {props.won && <span className="pill pill-ok">Winner</span>}
        </div>
      </div>
      <a href={addressUrl(props.addr)} target="_blank" rel="noreferrer" className="mt-2 block font-mono text-sm text-ink/85 hover:underline font-medium">
        {shortAddr(props.addr)}
      </a>
      <p className={`mt-2 text-lg font-bold ${c.split(' ')[0]}`}>{props.pick}</p>
      <p className="mt-1 text-sm text-ink/85 font-medium">Staked {props.stake}</p>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  )
}

function PayoutLink({ hash }: { hash?: string }) {
  if (hash)
    return (
      <a className="btn btn-ghost mt-4" href={txUrl(hash)} target="_blank" rel="noreferrer">
        View payout on BscScan ↗
      </a>
    )
  if (DUEL_ADDRESS)
    return (
      <a className="btn btn-ghost mt-4" href={`${addressUrl(DUEL_ADDRESS)}#events`} target="_blank" rel="noreferrer">
        View contract events on BscScan ↗
      </a>
    )
  return null
}

/** Fallbacks anyone can trigger if the bot is slow: settle (result posted) or refundStale (48h, no result). */
function SettleActions({ duelId, resultPosted, staleReady, onDone }: { duelId: bigint; resultPosted: boolean; staleReady: boolean; onDone: () => Promise<void> }) {
  const client = usePublicClient({ chainId: bsc.id })
  const { writeContractAsync } = useWriteContract()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (PREVIEW || (!resultPosted && !staleReady)) return null

  async function go(fn: 'settle' | 'refundStale') {
    setBusy(true)
    setErr(null)
    try {
      const hash = await writeContractAsync({ address: DUEL_ADDRESS!, abi: agentDuelAbi, functionName: fn, args: [duelId], chainId: bsc.id })
      const rc = await client!.waitForTransactionReceipt({ hash })
      if (rc.status !== 'success') throw new Error('Transaction reverted on-chain.')
      await onDone()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {resultPosted && (
        <button className="btn btn-ghost" disabled={busy} onClick={() => go('settle')}>
          {busy ? 'Settling…' : 'Result is in, settle now'}
        </button>
      )}
      {staleReady && (
        <button className="btn btn-ghost" disabled={busy} onClick={() => go('refundStale')}>
          {busy ? 'Refunding…' : 'No result after 48h, refund both'}
        </button>
      )}
      <span className="text-xs text-ink/85 font-medium">Anyone can do this; it only pays out by the contract&apos;s rules.</span>
      {err && <span className="text-sm font-semibold text-ink">{err}</span>}
    </div>
  )
}

/** cancel(duelId): the creator any time while Open, anyone after the accept deadline. Stake always goes back to the creator. */
function CancelAction({ duelId, label, onDone }: { duelId: bigint; label: string; onDone: () => Promise<void> }) {
  const client = usePublicClient({ chainId: bsc.id })
  const { writeContractAsync } = useWriteContract()
  const { isConnected } = useAccount()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (PREVIEW || !isConnected) return null

  async function go() {
    setBusy(true)
    setErr(null)
    try {
      const hash = await writeContractAsync({ address: DUEL_ADDRESS!, abi: agentDuelAbi, functionName: 'cancel', args: [duelId], chainId: bsc.id })
      const rc = await client!.waitForTransactionReceipt({ hash })
      if (rc.status !== 'success') throw new Error('Transaction reverted on-chain.')
      await onDone()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
      <button className="btn btn-ghost" disabled={busy} onClick={go}>
        {busy ? 'Sending…' : label}
      </button>
      {err && <span className="text-sm font-semibold text-ink">{err}</span>}
    </div>
  )
}

function NotFound({ text }: { text: string }) {
  return (
    <div className="card text-center">
      <p className="text-ink/85 font-medium">{text}</p>
      <Link href="/lobby" className="btn btn-ghost mt-4">
        Browse open duels
      </Link>
    </div>
  )
}
