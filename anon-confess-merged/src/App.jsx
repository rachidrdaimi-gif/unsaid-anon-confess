import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { getPseudoId } from './lib/pseudoId'
import { fetchOwnPseudoId } from './lib/authIdentity'
import { getBlockedIds, blockPseudoId, unblockPseudoId } from './lib/blocklist'
import TopNav from './components/TopNav'
import ConfessionForm from './components/ConfessionForm'
import ConfessionFeed from './components/ConfessionFeed'
import ProfilePanel from './components/ProfilePanel'
import NotificationsPanel from './components/NotificationsPanel'
import SearchPanel from './components/SearchPanel'
import AuthModal from './components/AuthModal'
import AdminPanel from './components/AdminPanel'
import TrendingFeed from './components/TrendingFeed'
import MessagesPanel from './components/MessagesPanel'
import MessagesFab from './components/MessagesFab'
import EncryptionNudge from './components/EncryptionNudge'

export default function App() {
  const [pseudoId, setPseudoId] = useState(getPseudoId)
  const [isSignedIn, setIsSignedIn] = useState(false)
  // False until the first session check finishes, so a returning member
  // doesn't see a "Sign in" button flash in the corner before their
  // profile button appears.
  const [authReady, setAuthReady] = useState(false)
  // Whether THIS signed-in account is a moderator — checked server-side via
  // am_i_admin() (see schema.sql section 17), never assumed client-side.
  // Only used to decide whether CommentThread shows a delete button on
  // every comment, not just the caller's own; the actual delete is
  // re-checked server-side regardless of what this says.
  const [isAdmin, setIsAdmin] = useState(false)
  const [refreshSignal, setRefreshSignal] = useState(0)
  const [activeTab, setActiveTab] = useState('home')
  const [authOpen, setAuthOpen] = useState(false)
  const [authInitialMode, setAuthInitialMode] = useState(null)
  const [adminOpen, setAdminOpen] = useState(false)
  // Home shows either the newest confessions or the trending ones.
  const [feedMode, setFeedMode] = useState('latest')
  // Private messages (registered accounts only). messagesPeer, when set,
  // opens straight into that conversation; null opens the list.
  const [messagesOpen, setMessagesOpen] = useState(false)
  const [messagesPeer, setMessagesPeer] = useState(null)
  const [messagesClosedCount, setMessagesClosedCount] = useState(0)
  // Which pseudo_id's profile is open, if any — null means closed, and
  // when open it may be either this browser's own id (from the PROFILE
  // button) or someone else's (from tapping their name/avatar on a post
  // or comment anywhere in the feed).
  const [viewingPseudoId, setViewingPseudoId] = useState(null)
  // Lifted up (rather than kept inside ConfessionFeed) so the "Blocked
  // users" list in ProfilePanel and the feed's own filtering always agree
  // on the current set, no matter which one last changed it.
  const [blockedIds, setBlockedIds] = useState(() => getBlockedIds())
  // Set once at startup from ?post=<id> in the URL (see ConfessionCard's
  // "Copy link" action) so a shared confession opens pinned at the top of
  // the home feed even if it's since scrolled off the normal page.
  const [focusPostId] = useState(() => new URLSearchParams(window.location.search).get('post'))

  function handleBlock(blockedPseudoId) {
    setBlockedIds(blockPseudoId(blockedPseudoId))
  }

  function handleUnblock(unblockedPseudoId) {
    setBlockedIds(unblockPseudoId(unblockedPseudoId))
  }

  function handleOpenProfile(targetPseudoId) {
    setViewingPseudoId(targetPseudoId ?? pseudoId)
  }

  function handleOpenMessages(peerPseudoId) {
    setViewingPseudoId(null)
    if (!isSignedIn) {
      setAuthOpen(true)
      return
    }
    setMessagesPeer(peerPseudoId ?? null)
    setMessagesOpen(true)
  }

  function handleCloseMessages() {
    setMessagesOpen(false)
    setMessagesPeer(null)
    setMessagesClosedCount((n) => n + 1)
  }

  // Signing out while the messages panel is open must close it.
  useEffect(() => {
    if (!isSignedIn) setMessagesOpen(false)
  }, [isSignedIn])

  useEffect(() => {
    let active = true

    async function syncFromSession(session) {
      if (session?.user) {
        const linkedPseudoId = await fetchOwnPseudoId(session.user.id)
        if (!active) return
        if (linkedPseudoId) {
          setPseudoId(linkedPseudoId)
          setIsSignedIn(true)
        }
        const { data: adminCheck } = await supabase.rpc('am_i_admin')
        if (active) setIsAdmin(Boolean(adminCheck))
      } else {
        setPseudoId(getPseudoId())
        setIsSignedIn(false)
        setIsAdmin(false)
      }
    }

    supabase.auth.getSession().then(async ({ data }) => {
      await syncFromSession(data.session)
      if (active) setAuthReady(true)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      syncFromSession(session)
      // Supabase lands the user back here with an active recovery session
      // after they click the emailed reset link — open straight to the
      // "choose a new password" screen instead of the normal sign-in form.
      if (event === 'PASSWORD_RECOVERY') {
        setAuthInitialMode('reset')
        setAuthOpen(true)
      }
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    function checkHash() {
      setAdminOpen(window.location.hash === '#admin')
    }
    checkHash()
    window.addEventListener('hashchange', checkHash)
    return () => window.removeEventListener('hashchange', checkHash)
  }, [])

  return (
    <div className="min-h-screen pb-16">
      <TopNav
        pseudoId={pseudoId}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenProfile={() => handleOpenProfile(pseudoId)}
        isSignedIn={isSignedIn}
        authReady={authReady}
        onRequestSignIn={() => setAuthOpen(true)}
      />

      <EncryptionNudge ownPseudoId={pseudoId} isSignedIn={isSignedIn} refreshKey={messagesClosedCount} onOpen={() => handleOpenMessages()} />
      <main className="mx-auto max-w-2xl px-4 pt-6 space-y-6">
        {activeTab === 'home' && (
          <>
            <ConfessionForm pseudoId={pseudoId} onPosted={() => setRefreshSignal((n) => n + 1)} />
            <div className="flex gap-2">
              {[
                { id: 'latest', label: 'Latest' },
                { id: 'trending', label: 'Trending' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFeedMode(m.id)}
                  aria-pressed={feedMode === m.id}
                  className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                    feedMode === m.id
                      ? 'border-hush-500/40 bg-hush-500/15 text-hush-300'
                      : 'border-white/10 text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {feedMode === 'latest' ? (
              <ConfessionFeed
                refreshSignal={refreshSignal}
                pseudoId={pseudoId}
                blockedIds={blockedIds}
                onBlocked={handleBlock}
                focusPostId={focusPostId}
                onOpenProfile={handleOpenProfile}
                isAdmin={isAdmin}
                isSignedIn={isSignedIn}
                onRequestSignIn={() => setAuthOpen(true)}
              />
            ) : (
              <TrendingFeed
                refreshSignal={refreshSignal}
                pseudoId={pseudoId}
                blockedIds={blockedIds}
                onBlocked={handleBlock}
                onOpenProfile={handleOpenProfile}
                isAdmin={isAdmin}
                isSignedIn={isSignedIn}
                onRequestSignIn={() => setAuthOpen(true)}
              />
            )}
          </>
        )}
        {activeTab === 'liked' && (
          <ConfessionFeed
            refreshSignal={refreshSignal}
            pseudoId={pseudoId}
            blockedIds={blockedIds}
            onBlocked={handleBlock}
            onlyLiked
            onOpenProfile={handleOpenProfile}
            isAdmin={isAdmin}
            isSignedIn={isSignedIn}
            onRequestSignIn={() => setAuthOpen(true)}
          />
        )}
        {activeTab === 'search' && <SearchPanel onOpenProfile={handleOpenProfile} />}
        {activeTab === 'notifications' && <NotificationsPanel pseudoId={pseudoId} refreshSignal={refreshSignal} />}
      </main>

      <footer className="mx-auto max-w-2xl px-4 pt-10 text-center text-xs text-zinc-600">
        Everything here is anonymous. Signing in only keeps your id the same
        across devices — your real name and email are never shown here or
        attached to anything you post. A profile picture is optional, tied
        only to your anonymous id, and never linked back to your real
        identity.
      </footer>

      {viewingPseudoId && (
        <ProfilePanel
          pseudoId={viewingPseudoId}
          ownPseudoId={pseudoId}
          isSignedIn={isSignedIn}
          onClose={() => setViewingPseudoId(null)}
          onRequestSignIn={() => {
            setViewingPseudoId(null)
            setAuthOpen(true)
          }}
          refreshSignal={refreshSignal}
          blockedIds={blockedIds}
          onUnblock={handleUnblock}
          onBlock={handleBlock}
          isAdmin={isAdmin}
          onOpenProfile={handleOpenProfile}
          onMessage={handleOpenMessages}
        />
      )}

      {authOpen && (
        <AuthModal
          onClose={() => { setAuthOpen(false); setAuthInitialMode(null) }}
          currentPseudoId={pseudoId}
          initialMode={authInitialMode}
        />
      )}

      {isSignedIn && !messagesOpen && (
        <MessagesFab ownPseudoId={pseudoId} onOpen={handleOpenMessages} refreshKey={messagesClosedCount} />
      )}

      {messagesOpen && isSignedIn && (
        <MessagesPanel ownPseudoId={pseudoId} initialPeer={messagesPeer} onClose={handleCloseMessages} />
      )}

      {adminOpen && (
        <AdminPanel
          onClose={() => {
            window.location.hash = ''
          }}
        />
      )}
    </div>
  )
}
