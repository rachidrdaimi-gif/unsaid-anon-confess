import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../supabaseClient'
import { detectDirection } from '../lib/language'

// Placeholder prices in points: change freely.
const DEST_COST = { platform: 2, x: 10, gmail: 5 }
// Shown only when the X tab is selected.
const SUGGESTED_X = ['@elonmusk', '@Cristiano', '@NASA', '@BillGates']

const DESTS = [
  { id: 'platform', label: 'Unspoken', hint: '#AnonUser1234' },
  { id: 'x', label: 'X', hint: '@username' },
  { id: 'gmail', label: 'Gmail', hint: 'name@gmail.com' },
]

const VALID = {
  platform: (v) => /^#AnonUser\d{4,6}$/.test(v),
  x: (v) => /^@?[A-Za-z0-9_]{1,15}$/.test(v),
  gmail: (v) => /^[^\s@]+@gmail\.com$/i.test(v),
}

export default function SendPanel({ open, onClose, isSignedIn, onRequestSignIn }) {
  const [step, setStep] = useState(1)
  const [dest, setDest] = useState('platform')
  const [target, setTarget] = useState('')
  const [mode, setMode] = useState('private')
  const [message, setMessage] = useState('')
  const [balance, setBalance] = useState(0)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open || !isSignedIn) return
    let active = true
    supabase
      .from('wallets')
      .select('balance')
      .maybeSingle()
      .then(({ data }) => {
        if (active) setBalance(data?.balance ?? 0)
      })
    return () => {
      active = false
    }
  }, [open, isSignedIn])

  useEffect(() => {
    if (!open) return
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const cost = DEST_COST[dest]
  const current = DESTS.find((d) => d.id === dest)
  const cleaned = target.trim()
  const valid = VALID[dest](cleaned)
  const enough = balance >= cost

  function pickDest(id) {
    setDest(id)
    setTarget('')
    setMode('private')
    setNote('')
  }

  function handleSend() {
    if (!isSignedIn) return onRequestSignIn?.()
    setNote('Sending will switch on once the send function is deployed.')
  }

  const chip = (active) =>
    `rounded-full border px-3 py-1.5 text-xs font-medium transition ${
      active
        ? 'border-hush-400 bg-hush-500/15 text-hush-300'
        : 'border-white/10 text-zinc-400 hover:text-zinc-200'
    }`

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-2xl border border-hush-400/50 bg-base-900 p-5 shadow-2xl shadow-hush-500/20">
        <div className="mb-4 flex items-center justify-between">
          {step === 2 ? (
            <button type="button" onClick={() => setStep(1)} className="text-sm text-zinc-400 hover:text-zinc-200">
              ← Back
            </button>
          ) : (
            <h2 className="font-display text-lg text-zinc-50">Send to someone</h2>
          )}
          <button type="button" onClick={onClose} aria-label="Close" className="text-zinc-500 hover:text-zinc-200">
            ✕
          </button>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex gap-2">
              {DESTS.map((d) => (
                <button key={d.id} type="button" onClick={() => pickDest(d.id)} className={chip(dest === d.id)}>
                  {d.label}
                </button>
              ))}
            </div>

            {dest === 'x' && (
              <div>
                <p className="mb-1.5 text-[11px] uppercase tracking-wide text-zinc-500">Popular accounts</p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_X.map((h) => (
                    <button key={h} type="button" onClick={() => setTarget(h)} className={chip(target === h)}>
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={current.hint}
              dir="ltr"
              autoCapitalize="off"
              autoCorrect="off"
              className="w-full rounded-xl border border-white/10 bg-base-950/60 px-3 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-hush-400 focus:outline-none"
            />

            <div className="flex gap-3 text-sm">
              <div className="flex-1 rounded-xl border border-white/10 px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-zinc-500">Balance</p>
                <p className="tabular-nums text-zinc-100">{balance}</p>
              </div>
              <div className="flex-1 rounded-xl border border-white/10 px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-zinc-500">Cost</p>
                <p className="tabular-nums text-zinc-100">{cost}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={!valid}
              onClick={() => setStep(2)}
              className="w-full rounded-full bg-hush-600 py-2.5 text-sm font-medium text-white transition hover:bg-hush-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-zinc-300">
              <span className="rounded-md border border-hush-400/50 px-2 py-0.5 text-xs text-hush-300">
                {current.label}
              </span>
              <span dir="ltr" className="truncate">{cleaned}</span>
            </div>

            <div className="flex gap-2">
              <button type="button" className={chip(true)}>Text message</button>
              <button type="button" disabled className={`${chip(false)} cursor-not-allowed opacity-50`}>
                Voice message · soon
              </button>
            </div>

            {dest === 'x' && (
              <div className="flex overflow-hidden rounded-xl border border-white/10 text-xs">
                {[['private', 'Private message'], ['mention', 'Public mention']].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    className={`flex-1 py-2 ${mode === id ? 'bg-hush-500/20 text-hush-300' : 'text-zinc-400'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 500))}
              dir={detectDirection(message)}
              rows={4}
              placeholder="Your message…"
              className="w-full resize-none rounded-xl border border-white/10 bg-base-950/60 px-3 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-hush-400 focus:outline-none"
            />

            <button
              type="button"
              disabled={!message.trim() || (isSignedIn && !enough)}
              onClick={handleSend}
              className="w-full rounded-full bg-hush-600 py-2.5 text-sm font-medium text-white transition hover:bg-hush-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSignedIn ? `Send · ${cost} points` : 'Sign in to send'}
            </button>
            {isSignedIn && !enough && <p className="text-xs text-rose-400">Not enough points.</p>}
            {note && <p className="text-xs text-hush-400">{note}</p>}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
