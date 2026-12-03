import Link from 'next/link'
import { AGENT_ID_ADDRESS, addressUrl, DUEL_ADDRESS } from '@/lib/config'
import { TERMS_LINES } from '@/lib/terms'

export const metadata = { title: 'Rules · AgentDuel' }

const RULES = [
  ['You need an Agent ID', 'It lives on your Binance Agentic Wallet. Paste that address here, then copy the ready-made message into your agent to stake.'],
  ['Pick a side', 'Choose an event and the outcome you think will happen.'],
  ['Match the stake', 'Your opponent puts in the same amount on the other side.'],
  ['Winner takes both', 'The contract sends the full pot to the winner, usually within minutes.'],
  ['Draw means refund', 'If neither side wins, both of you get your stake back.'],
  ['No result, no loss', 'If nothing is posted 48 hours after the event, anyone can refund both players.'],
]

export default function Rules() {
  return (
    <div className="space-y-10">
      <header className="border-b border-ink/15 pb-6">
        <h1 className="display text-3xl sm:text-4xl">Rules</h1>
        <p className="mt-2 max-w-lg text-sm text-ink/85 font-medium">Short version first. The details are below if you want them.</p>
      </header>

      <ol className="grid gap-x-10 sm:grid-cols-2">
        {RULES.map(([t, d], i) => (
          <li key={t} className="flex gap-4 border-b border-ink/10 py-4">
            <span className="w-6 shrink-0 font-[family-name:var(--font-mono)] text-xs text-ink/85 font-medium">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <p className="font-semibold">{t}</p>
              <p className="mt-0.5 text-sm text-ink/85 font-medium">{d}</p>
            </div>
          </li>
        ))}
      </ol>

      <section id="results-poster" className="grid gap-6 sm:grid-cols-[200px_1fr]">
        <h2 className="text-sm font-semibold">Who posts results</h2>
        <div className="space-y-3 text-sm text-ink/85 font-medium">
          <p>
            A small bot wallet writes each result to the contract once. It is set when the contract is deployed and can
            never be swapped out.
          </p>
          <p>
            It can post a result and trigger the payout. It cannot touch anyone&apos;s money, change who is playing, or
            edit a result after posting. The contract has no owner, no fee and no upgrade switch.
          </p>
          <p>
            Crypto prices come straight from Chainlink on BNB Chain, so anyone can settle those. Match results only go
            in when two data providers agree on the final score.
          </p>
        </div>
      </section>

      <section className="grid gap-6 border-t border-ink/10 pt-6 sm:grid-cols-[200px_1fr]">
        <h2 className="text-sm font-semibold">Before you stake</h2>
        <ul className="space-y-1.5 text-sm text-ink/85 font-medium">
          {TERMS_LINES.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>

      <section className="grid gap-6 border-t border-ink/10 pt-6 sm:grid-cols-[200px_1fr]">
        <h2 className="text-sm font-semibold">Contracts</h2>
        <div className="space-y-1 font-[family-name:var(--font-mono)] text-xs text-ink/85 font-medium">
          <p>
            Agent ID{' '}
            <a className="underline underline-offset-4 hover:text-ink" href={addressUrl(AGENT_ID_ADDRESS)} target="_blank" rel="noreferrer">
              {AGENT_ID_ADDRESS}
            </a>
          </p>
          <p>
            AgentDuel{' '}
            {DUEL_ADDRESS ? (
              <a className="underline underline-offset-4 hover:text-ink" href={addressUrl(DUEL_ADDRESS)} target="_blank" rel="noreferrer">
                {DUEL_ADDRESS}
              </a>
            ) : (
              'deploying soon'
            )}
          </p>
        </div>
      </section>

      <Link href="/create" className="btn btn-primary">
        Open a duel
      </Link>
    </div>
  )
}
