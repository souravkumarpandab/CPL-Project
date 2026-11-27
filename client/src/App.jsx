import React, { useCallback, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from './api';
import AdminAuthModal from './components/AdminAuthModal';
import AdminPanel from './components/AdminPanel';
import Header from './components/Header';
import HomePage from './components/HomePage';
import LiveAuctionStage from './components/LiveAuctionStage';
import PhotoCropModal from './components/PhotoCropModal';
import PlayersPool from './components/PlayersPool';
import ProjectorView from './components/ProjectorView';
import StatsAndHistory from './components/StatsAndHistory';
import TeamDashboard from './components/TeamDashboard';
import { soundFx } from './utils/sound';

export default function App() {
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('home');
  const [projectorMode, setProjectorMode] = useState(() =>
    new URLSearchParams(window.location.search).get('mode') === 'projector'
  );
  const [isAdmin, setIsAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [toast, setToast] = useState(null);
  const [cropPlayer, setCropPlayer] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Verify existing admin token & initial state (auto-clear sold in Test Mode on refresh)
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        let data = await api.getState();
        if (getStoredToken()) {
          const authRes = await api.verifyAuth();
          if (!cancelled) {
            const valid = Boolean(authRes.valid);
            setIsAdmin(valid);
            if (!valid) {
              setStoredToken('');
            } else if (data?.settings?.test_reset_on_refresh === '1') {
              await api.resetAuction(false);
              const startedRes = await api.startAuction();
              if (startedRes?.snapshot) data = startedRes.snapshot;
            }
          }
        }
        if (!cancelled) setSnapshot(data);
      } catch (err) {
        if (!cancelled) showToast(err.message, 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  // Real-time SSE sync
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onopen = () => setSseConnected(true);
    es.addEventListener('snapshot', (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.snapshot) {
          setSnapshot(parsed.snapshot);
        }
      } catch {
        // ignore malformed event
      }
    });
    es.onerror = () => setSseConnected(false);
    return () => es.close();
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => { });
    } else {
      document.exitFullscreen?.().catch(() => { });
    }
  }

  function toggleMute() {
    soundFx.muted = !muted;
    setMuted(!muted);
  }

  function openProjectorWindow() {
    const url = `${window.location.origin}/?mode=projector`;
    window.open(url, 'CPL_Projector_Display', 'noopener,noreferrer');
  }

  async function handleLogin(passcode) {
    const res = await api.login(passcode);
    setStoredToken(res.token);
    setIsAdmin(true);
    showToast('Administrator access unlocked.', 'success');
  }

  async function handleLogout() {
    await api.logout().catch(() => { });
    setStoredToken('');
    setIsAdmin(false);
    showToast('Administrator controls locked.', 'info');
  }

  const wrap = useCallback(
    (fn, successMsg) => async (...args) => {
      try {
        const res = await fn(...args);
        if (res?.snapshot) setSnapshot(res.snapshot);
        if (successMsg) showToast(successMsg, 'success');
        return res;
      } catch (err) {
        if (err.code === 'ADMIN_AUTH_REQUIRED') {
          setIsAdmin(false);
          setStoredToken('');
          setAuthModalOpen(true);
        }
        showToast(err.message || 'Action failed', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const actions = {
    startAuction: wrap(api.startAuction, 'Auction started!'),
    pauseAuction: wrap(api.pauseAuction, 'Auction paused.'),
    resumeAuction: wrap(api.resumeAuction, 'Auction resumed.'),
    selectCategory: wrap(api.selectCategory),
    drawSix: wrap(api.drawSix, 'Players shuffled (6-player queue updated)!'),
    selectPlayer: wrap(api.selectPlayer),
    startBidding: wrap(api.startBidding),
    placeBid: wrap(api.placeBid),
    incrementBid: wrap(api.incrementBid),
    markSold: wrap(api.markSold),
    markUnsold: wrap(api.markUnsold),
    nextPlayer: wrap(api.nextPlayer),
    skipPlayer: wrap(api.skipPlayer, 'Shuffled to a random player!'),
    clearOutcome: wrap(api.clearOutcome),
    undo: wrap(async () => {
      const res = await api.undo();
      showToast(`Undid: ${res.undone}`, 'info');
      return res;
    }),
    resetAuction: wrap(api.resetAuction, 'Auction reset completed.'),
  };

  const testResetOnRefresh = snapshot?.settings?.test_reset_on_refresh === '1';

  const handleToggleTestReset = useCallback(async () => {
    try {
      const nextVal = testResetOnRefresh ? '0' : '1';
      const res = await api.updateSettings({ test_reset_on_refresh: nextVal });
      if (res?.snapshot) setSnapshot(res.snapshot);
      showToast(
        nextVal === '1'
          ? 'Test Mode ON: Page refresh will clear all sold details.'
          : 'Live Mode ON: Auction progress will be preserved on refresh.',
        'info'
      );
    } catch (err) {
      showToast(err.message || 'Failed to update mode', 'error');
    }
  }, [testResetOnRefresh, showToast]);

  if (loading || !snapshot) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stadium-950 text-white">
        <div className="h-14 w-14 animate-spin rounded-full border-4 border-gold-400/25 border-t-gold-400" />
        <div className="mt-4 font-display text-3xl uppercase tracking-widest text-gold-300">
          Loading CPL Season 8 Auction...
        </div>
      </div>
    );
  }

  if (projectorMode) {
    return (
      <ProjectorView
        snapshot={snapshot}
        onExit={() => setProjectorMode(false)}
      />
    );
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-10">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        settings={snapshot.settings}
        auctionStatus={snapshot.auction.status}
        isAdmin={isAdmin}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
        muted={muted}
        onToggleMute={toggleMute}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onOpenProjector={openProjectorWindow}
        sseConnected={sseConnected}
        testResetOnRefresh={testResetOnRefresh}
        onToggleTestReset={handleToggleTestReset}
      />

      {activeTab === 'home' && (
        <HomePage
          snapshot={snapshot}
          onEnterAuction={() => setActiveTab('live')}
          onViewTeams={() => setActiveTab('teams')}
          onOpenProjector={openProjectorWindow}
        />
      )}

      {activeTab === 'live' && (
        <LiveAuctionStage
          snapshot={snapshot}
          isAdmin={isAdmin}
          isFullscreen={isFullscreen}
          actions={actions}
          onOpenAuth={() => setAuthModalOpen(true)}
          onGoToAdmin={() => setActiveTab('admin')}
          onEditCrop={(p) => setCropPlayer(p)}
        />
      )}

      {activeTab === 'teams' && (
        <TeamDashboard
          snapshot={snapshot}
          isAdmin={isAdmin}
          onUpdateTeam={wrap(api.updateTeam, 'Team updated!')}
          onUploadLogo={wrap(api.uploadTeamLogo, 'Team logo updated!')}
        />
      )}

      {activeTab === 'players' && (
        <PlayersPool
          snapshot={snapshot}
          isAdmin={isAdmin}
          onUploadPlayerPhoto={wrap(
            api.uploadPlayerPhoto,
            'Player photo uploaded & face centered!'
          )}
          onEditCrop={(p) => setCropPlayer(p)}
        />
      )}

      {activeTab === 'stats' && <StatsAndHistory snapshot={snapshot} />}

      {activeTab === 'admin' && (
        <AdminPanel
          snapshot={snapshot}
          isAdmin={isAdmin}
          onOpenAuth={() => setAuthModalOpen(true)}
          actions={actions}
          onUploadExcel={wrap(api.uploadExcel, 'Excel players imported!')}
          onRefreshExcel={wrap(api.refreshExcel, 'Excel data refreshed!')}
          onCachePhotos={wrap(api.cacheAllPhotos, 'Photo caching & face detection finished!')}
          onDetectFaces={wrap(api.detectFaces, 'Face detection completed!')}
          onUploadBatchPhotos={wrap(
            api.uploadPlayerPhotosBatch,
            'Batch photos matched & face detection completed!'
          )}
          onLoadDemo={wrap(api.loadDemo, 'Demo players loaded for testing!')}
          onUpdateSettings={wrap(async (payload) => {
            const res = await api.updateSettings(payload);
            if (res?.token) setStoredToken(res.token);
            return res;
          }, 'Settings saved!')}
          onUpdateTeam={wrap(api.updateTeam, 'Team updated!')}
          onUploadLogo={wrap(api.uploadTeamLogo, 'Team logo uploaded!')}
          testResetOnRefresh={testResetOnRefresh}
          onToggleTestReset={handleToggleTestReset}
        />
      )}

      <AdminAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLogin={handleLogin}
      />

      <PhotoCropModal
        player={cropPlayer}
        open={Boolean(cropPlayer)}
        onClose={() => setCropPlayer(null)}
        onSave={wrap(api.updatePlayerPhotoFit, 'Photo crop & fit saved!')}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 left-3 right-3 z-50 sm:bottom-5 sm:left-auto sm:right-5">
          <div
            className={`rounded-xl border px-4 py-3 text-sm font-semibold shadow-2xl backdrop-blur-md ${toast.type === 'error'
              ? 'border-rose-400/60 bg-rose-950/90 text-rose-100'
              : toast.type === 'success'
                ? 'border-emerald-400/60 bg-emerald-950/90 text-emerald-100'
                : 'border-gold-400/50 bg-stadium-900/95 text-gold-200'
              }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
