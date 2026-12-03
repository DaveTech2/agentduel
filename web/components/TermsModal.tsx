'use client'

import { useEffect, type ReactNode } from 'react'
import { TERMS_LINES, TERMS_TITLE } from '@/lib/terms'

/** Shown before EVERY stake. Confirm button only. */
export function TermsModal({
  open,
  summary,
  onConfirm,
  onCancel,
}: {
  open: boolean
  summary: ReactNode
  onConfirm: () => void
  onCancel: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-ink/10 bg-panel p-6 shadow-2xl sm:rounded-3xl sm:p-8">
        <h2 className="display text-2xl">{TERMS_TITLE}</h2>
        <div className="mt-4 rounded-2xl bg-brand/15 p-4 text-sm">{summary}</div>
        <ul className="mt-4 space-y-2 text-sm text-ink/80">
          {TERMS_LINES.map((l) => (
            <li key={l} className="flex gap-2">
              <span className="text-gold">•</span>
              <span className={/lose your entire stake/i.test(l) ? 'font-semibold text-gold' : ''}>{l}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex gap-3">
          <button className="btn btn-ghost flex-1" onClick={onCancel}>
            Back
          </button>
          <button className="btn btn-primary flex-1" onClick={onConfirm}>
            Confirm
          </button>
        </div>
      </div>
    </div>
  )
}
