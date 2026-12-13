import { useEffect, useState } from 'react'
import { getKeyState } from '../lib/e2ee'

export default function EncryptionNudge({ ownPseudoId, isSignedIn, refreshKey, onOpen }) {
  const [needsSetup, setNeedsSetup] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (!isSignedIn || !ownPseudoId) {
      setNeedsSetup(false)
      return
    }
    let cancelled = false
    getKeyState(ownPseudoId)
      .then((s) => {
        if (!cancelled) setNeedsSetup(s === 'setup')
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isSignedIn, ownPseudoId, refreshKey])

  if (!needsSetup || dismissed) return null

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-hush-500/30 bg-hush-500/10 px-4 py-3">
        <p className="min-w-0 text-xs leading-relaxed text-hush-300">
          🔒 Turn on private messages so people can write to you.
        </p>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => onOpen()}
            className="rounded-full border border-hush-500/40 px-3 py-1.5 text-xs text-hush-300 hover:bg-hush-500/20"
          >
            Set up
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  )
}
