import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DesertRunnerEngine, HudSnapshot } from './game/engine';
import { CharacterId, GameState, RunStatsSnapshot } from './game/types';

function RoadrunnerBadgeSvg({ className = 'w-8 h-8 sm:w-9 sm:h-9 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#1d4ed8" stroke="#1d120c" strokeWidth="3.5" />
      <path d="M9 44 Q32 58 55 44" fill="#38bdf8" opacity="0.35" />
      <path d="M24 22 L14 8 L28 17 L27 5 L36 18 L41 9 L40 21 Z" fill="#4f46e5" stroke="#1d120c" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M19 46 Q25 36 33 45 Q28 53 19 46 Z" fill="#fef3c7" stroke="#1d120c" strokeWidth="2" />
      <circle cx="31" cy="31" r="12.5" fill="#3b82f6" stroke="#1d120c" strokeWidth="2.5" />
      <path d="M35 23 A 5.2 5.2 0 1 1 35 33.4" fill="#ffffff" stroke="#1d120c" strokeWidth="2" />
      <circle cx="35.5" cy="28" r="4.8" fill="#ffffff" stroke="#1d120c" strokeWidth="2" />
      <circle cx="37" cy="28" r="2.1" fill="#1d120c" />
      <circle cx="37.8" cy="27" r="0.8" fill="#ffffff" />
      <path d="M39 30 L58 34 L39 36 Z" fill="#f59e0b" stroke="#1d120c" strokeWidth="2.3" strokeLinejoin="round" />
      <path d="M39 36 L53 39 L38 41 Z" fill="#d97706" stroke="#1d120c" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

function CoyoteBadgeSvg({ className = 'w-8 h-8 sm:w-9 sm:h-9 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#9a3412" stroke="#1d120c" strokeWidth="3.5" />
      <path d="M21 24 L14 7 L29 19 Z" fill="#a15c34" stroke="#1d120c" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M20 20 L17 11 L25 18 Z" fill="#f9a8d4" />
      <path d="M38 22 L45 6 L48 23 Z" fill="#a15c34" stroke="#1d120c" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M40 19 L44 10 L46 20 Z" fill="#f9a8d4" />
      <path d="M16 32 L21 28 L18 35 L23 38 L18 41 L29 44 L42 35 L39 21 L23 21 Z" fill="#a15c34" stroke="#1d120c" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M31 30 L57 35 L33 43 Z" fill="#f6deb6" stroke="#1d120c" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M37 38 L39 42 L41 38 Z" fill="#fff8dc" stroke="#1d120c" strokeWidth="1.2" />
      <circle cx="55.5" cy="35" r="3.6" fill="#1d120c" />
      <circle cx="35" cy="26.5" r="4.5" fill="#fef08a" stroke="#1d120c" strokeWidth="2" />
      <path d="M30 23 L40 25.5" stroke="#1d120c" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="36.2" cy="27" r="1.9" fill="#1d120c" />
    </svg>
  );
}

function BirdseedIconSvg() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" aria-hidden="true">
      <path d="M4 13 C4 18, 20 18, 20 13 Z" fill="#b45309" stroke="#1d120c" strokeWidth="2" />
      <path d="M6 13 C8 7, 16 7, 18 13 Z" fill="#facc15" stroke="#1d120c" strokeWidth="2" />
      <circle cx="10" cy="10.5" r="1.1" fill="#fef08a" />
      <circle cx="14" cy="11" r="1.1" fill="#fef08a" />
    </svg>
  );
}

function VolumeSvg({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true">
      <path
        d="M4 9 H8 L13 5 V19 L8 15 H4 Z"
        fill="#1d120c"
        stroke="#1d120c"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="M16 9 L21 15 M21 9 L16 15" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />
      ) : (
        <path d="M16 8.5 C18 10.5, 18 13.5, 16 15.5 M19 6 C22 9.5, 22 14.5, 19 18" fill="none" stroke="#1d120c" strokeWidth="2.2" strokeLinecap="round" />
      )}
    </svg>
  );
}

function PauseSvg() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1.5" fill="#1d120c" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.5" fill="#1d120c" />
    </svg>
  );
}

function FullscreenSvg({ isFullscreen }: { isFullscreen: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true">
      {isFullscreen ? (
        <path
          d="M9 4V9H4 M15 4V9H20 M9 20V15H4 M15 20V15H20"
          fill="none"
          stroke="#1d120c"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M4 9V4H9 M20 9V4H15 M4 15V20H9 M20 15V20H15"
          fill="none"
          stroke="#1d120c"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function TitleEmblemSvg() {
  return (
    <svg
      viewBox="0 0 560 155"
      className="w-full max-w-[250px] sm:max-w-[360px] md:max-w-[430px] [@media(max-height:540px)]:max-w-[215px] h-auto drop-shadow-[0_4px_0_rgba(29,18,12,0.95)]"
      role="img"
      aria-label="¡Mic, mic! Desert Chase"
    >
      {/* Desert Burst Starburst Plaque */}
      <polygon
        points="28,42 95,18 180,26 280,8 380,24 468,16 534,44 516,94 538,132 452,140 356,128 280,146 202,130 108,142 24,126 44,86"
        fill="#ffd426"
        stroke="#1d120c"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <polygon
        points="42,49 104,28 185,35 280,19 376,33 458,26 518,49 502,91 521,122 444,129 354,118 280,134 205,119 116,130 40,117 58,84"
        fill="#ff5c1a"
        stroke="#1d120c"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <text
        x="280"
        y="83"
        textAnchor="middle"
        fill="#fff8dc"
        stroke="#1d120c"
        strokeWidth="12"
        paintOrder="stroke fill"
        style={{ fontFamily: "'Bangers', Impact, sans-serif", fontSize: '64px', letterSpacing: '3px' }}
      >
        ¡MIC, MIC!
      </text>
      <text
        x="280"
        y="120"
        textAnchor="middle"
        fill="#fef08a"
        stroke="#1d120c"
        strokeWidth="8"
        paintOrder="stroke fill"
        style={{ fontFamily: "'Bangers', Impact, sans-serif", fontSize: '30px', letterSpacing: '4px' }}
      >
        DESERT CHASE 3D
      </text>
    </svg>
  );
}

export default function App() {
  const appContainerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DesertRunnerEngine | null>(null);
  const turboBarRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [character, setCharacter] = useState<CharacterId>('roadrunner');
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    distance: 0,
    seedCount: 0,
    bestScore: 0,
    turboCharge: 100,
    turboActive: false,
  });
  const [runOver, setRunOver] = useState<RunStatsSnapshot | null>(null);

  const syncBodyState = useCallback((next: GameState) => {
    setGameState(next);
    document.body.dataset.state = next;
  }, []);

  const handleStart = useCallback(
    (charOverride?: CharacterId) => {
      const chosen = charOverride ?? character;
      setRunOver(null);
      syncBodyState('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      engineRef.current?.startRun(chosen);
    },
    [character, syncBodyState],
  );

  const handleTogglePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const curr = engine.getGameState();
    if (curr === 'playing') {
      engine.setPaused(true);
      syncBodyState('paused');
    } else if (curr === 'paused') {
      engine.setPaused(false);
      syncBodyState('playing');
    }
  }, [syncBodyState]);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
    setRunOver(null);
    syncBodyState('title');
  }, [syncBodyState]);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.unlock();
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    setMuted(next);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const activeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

    if (activeFs) {
      try {
        const exitPromise = doc.exitFullscreen
          ? doc.exitFullscreen()
          : doc.webkitExitFullscreen?.();
        Promise.resolve(exitPromise).catch(() => {});
      } catch {
        // Ignore fullscreen exit errors in restricted iframes
      }
      return;
    }

    const target = (appContainerRef.current ?? document.documentElement) as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      const reqPromise = target.requestFullscreen
        ? target.requestFullscreen()
        : target.webkitRequestFullscreen?.();
      Promise.resolve(reqPromise).catch(() => {});
    } catch {
      // Ignore fullscreen request errors in restricted iframes
    }
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  // Mount Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new DesertRunnerEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onGameOver: (snapshot) => {
        setRunOver(snapshot);
        syncBodyState('gameover');
      },
      onTurboProgressDom: (charge, active) => {
        if (turboBarRef.current) {
          const pct = active ? 100 : Math.max(0, Math.min(100, charge));
          turboBarRef.current.style.transform = `scaleX(${pct / 100})`;
        }
      },
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      syncBodyState('playing');
      engine.startRun('roadrunner');
    } else {
      syncBodyState('title');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [syncBodyState]);

  // Unified keyboard listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const engine = engineRef.current;
      if (!engine) return;
      const state = engine.getGameState();

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (e.code === 'KeyF') {
        e.preventDefault();
        handleToggleFullscreen();
        return;
      }

      if (state === 'title') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          setCharacter('roadrunner');
          engine.setCharacter('roadrunner');
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          setCharacter('coyote');
          engine.setCharacter('coyote');
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (state === 'gameover') {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (state !== 'playing') return;

      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          engine.inputLane(-1);
          break;
        case 'ArrowRight':
        case 'KeyD':
          engine.inputLane(1);
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          e.preventDefault();
          engine.inputJump();
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          engine.inputDuck();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          engine.inputTurbo();
          break;
        case 'KeyR':
          handleStart();
          break;
      }
    };

    const onBlur = () => {
      touchStartRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleStart, handleToggleFullscreen, handleToggleMute, handleTogglePause]);

  // Touch swipe controls across canvas
  const handleTouchStart = (e: React.TouchEvent) => {
    engineRef.current?.audio.unlock();
    if (e.touches.length === 0) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    if (!start || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    const threshold = 22;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      engineRef.current?.inputLane(dx > 0 ? 1 : -1);
    } else if (dy < 0) {
      engineRef.current?.inputJump();
    } else {
      engineRef.current?.inputDuck();
    }
    touchStartRef.current = null;
  };

  const handleTouchEnd = () => {
    touchStartRef.current = null;
  };

  const handleSelectCharacter = (charId: CharacterId) => {
    setCharacter(charId);
    engineRef.current?.setCharacter(charId);
    engineRef.current?.audio.unlock();
  };

  const turboReady = hud.turboCharge >= 100 && !hud.turboActive;

  return (
    <div
      ref={appContainerRef}
      className="relative w-screen h-screen overflow-hidden bg-[#29a8df]"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* Isolated WebGL Mount Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {/* Cartoon Screen-Edge Speed Tunnel Overlay during ¡Mic, mic! Turbo */}
      {gameState === 'playing' && hud.turboActive && (
        <div className="pointer-events-none fixed inset-0 z-10">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(56,189,248,0) 48%, rgba(14,165,233,0.28) 78%, rgba(250,204,21,0.45) 100%)',
            }}
          />
          <svg
            viewBox="0 0 1000 600"
            preserveAspectRatio="none"
            className="w-full h-full opacity-75"
            aria-hidden="true"
          >
            {Array.from({ length: 36 }).map((_, i) => {
              const angle = (i / 36) * Math.PI * 2;
              const innerR = i % 2 === 0 ? 275 : 320;
              const x1 = 500 + Math.cos(angle) * innerR;
              const y1 = 300 + Math.sin(angle) * (innerR * 0.62);
              const x2 = 500 + Math.cos(angle) * 650;
              const y2 = 300 + Math.sin(angle) * 440;
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fef08a' : '#38bdf8'}
                  strokeWidth={i % 2 === 0 ? 6 : 3.5}
                  strokeLinecap="round"
                />
              );
            })}
          </svg>
          {/* Non-intrusive comic ¡MIC, MIC! starburst callout in upper corner */}
          <div className="absolute top-20 right-4 sm:right-6">
            <div className="bg-[#ffd426] border-[3px] border-[#1d120c] shadow-[0_4px_0_#1d120c] rounded-2xl px-4 py-1.5 -rotate-6">
              <span className="font-cartoon text-2xl sm:text-3xl text-[#ff3b1a] text-stroke-sm tracking-wide">
                ¡MIC, MIC!
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TITLE SCREEN OVERLAY */}
      {gameState === 'title' && (
        <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-between px-3 py-2.5 sm:px-4 sm:py-4 z-20">
          {/* Top Bar: Compact Utility Buttons + Upper Sky Title Lockup */}
          <div className="w-full max-w-5xl flex flex-col items-center">
            <div className="w-full flex justify-end gap-1.5 sm:gap-2 relative z-10">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleToggleFullscreen();
                }}
                aria-label={isFullscreen ? 'Salir de pantalla completa [F]' : 'Pantalla completa [F]'}
                title={isFullscreen ? 'Salir de pantalla completa [F]' : 'Pantalla completa [F]'}
                className="pointer-events-auto cartoon-btn bg-[#fff6dc] w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center"
              >
                <FullscreenSvg isFullscreen={isFullscreen} />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleToggleMute();
                }}
                aria-label={muted ? 'Activar sonido [M]' : 'Silenciar sonido [M]'}
                title={muted ? 'Activar sonido [M]' : 'Silenciar sonido [M]'}
                className="pointer-events-auto cartoon-btn bg-[#fff6dc] w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center"
              >
                <VolumeSvg muted={muted} />
              </button>
            </div>
            <div className="w-full flex justify-center -mt-7 sm:-mt-8 [@media(max-height:540px)]:-mt-8 px-2">
              <TitleEmblemSvg />
            </div>
          </div>

          {/* Open Center Desert Highway Showcase so characters remain clearly visible */}
          <div className="flex-1" />

          {/* Compact Bottom Character Selector & Start CTA */}
          <div className="w-full max-w-md sm:max-w-lg [@media(max-height:540px)]:max-w-2xl flex flex-col items-center gap-1.5 sm:gap-2 mb-0.5">
            <div className="w-full flex flex-col [@media(max-height:540px)]:flex-row items-center gap-2 [@media(max-height:540px)]:gap-2.5">
              <div className="grid grid-cols-2 gap-2 w-full [@media(max-height:540px)]:flex-1">
                <button
                  type="button"
                  onClick={() => handleSelectCharacter('roadrunner')}
                  aria-pressed={character === 'roadrunner'}
                  className={`pointer-events-auto cartoon-btn rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2 text-left ${
                    character === 'roadrunner'
                      ? 'bg-[#ffd426] ring-3 ring-[#ff5c1a]'
                      : 'bg-[#fff6dc]/95 hover:bg-[#fff6dc]'
                  }`}
                >
                  <RoadrunnerBadgeSvg className="w-7 h-7 sm:w-9 sm:h-9 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-cartoon text-base sm:text-xl text-[#1d120c] leading-none truncate">
                      CORRECAMINOS
                    </div>
                    <div className="text-[10px] sm:text-[11px] font-bold text-[#6c3812] leading-tight mt-0.5 [@media(max-height:460px)]:hidden">
                      Huye del Coyote
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectCharacter('coyote')}
                  aria-pressed={character === 'coyote'}
                  className={`pointer-events-auto cartoon-btn rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2 text-left ${
                    character === 'coyote'
                      ? 'bg-[#ffd426] ring-3 ring-[#ff5c1a]'
                      : 'bg-[#fff6dc]/95 hover:bg-[#fff6dc]'
                  }`}
                >
                  <CoyoteBadgeSvg className="w-7 h-7 sm:w-9 sm:h-9 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-cartoon text-base sm:text-xl text-[#1d120c] leading-none truncate">
                      EL COYOTE
                    </div>
                    <div className="text-[10px] sm:text-[11px] font-bold text-[#6c3812] leading-tight mt-0.5 [@media(max-height:460px)]:hidden">
                      Esquiva tus ACME
                    </div>
                  </div>
                </button>
              </div>

              <button
                type="button"
                data-start="true"
                onClick={() => handleStart()}
                className="pointer-events-auto cartoon-btn bg-[#22c55e] hover:bg-[#16a34a] text-[#fff8dc] font-cartoon text-xl sm:text-2xl px-7 sm:px-9 py-1.5 sm:py-2 rounded-xl text-stroke-sm shrink-0"
              >
                ¡A CORRER!
              </button>
            </div>

            <p className="hidden lg:block [@media(max-height:540px)]:hidden text-xs font-bold text-[#fff8dc] text-stroke-sm text-center">
              ← → / A D Carriles · ↑ / W / Espacio Saltar · ↓ / S Agacharse · Shift ¡Mic, mic!
            </p>
          </div>
        </div>
      )}

      {/* PLAYING HUD */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-2.5 sm:p-4 z-20">
          {/* Top Perimeter Clusters */}
          <div className="flex items-start justify-between gap-2">
            {/* Score / Distance / Birdseed / Record Plaque */}
            <div className="bg-[#fff6dc]/95 border-[3px] border-[#1d120c] shadow-[0_4px_0_#1d120c] rounded-xl sm:rounded-2xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 flex items-center gap-3 sm:gap-5">
              <div>
                <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#8c4314]">
                  PUNTOS
                </div>
                <div
                  data-testid="hud-score"
                  className="font-cartoon text-xl sm:text-3xl text-[#1d120c] tabular-nums leading-none"
                >
                  {hud.score}
                </div>
              </div>

              <div className="h-7 sm:h-8 w-[2px] bg-[#1d120c]/20" />

              <div>
                <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#8c4314]">
                  DISTANCIA
                </div>
                <div className="font-cartoon text-lg sm:text-2xl text-[#d9480f] tabular-nums leading-none">
                  {hud.distance}m
                </div>
              </div>

              <div className="h-7 sm:h-8 w-[2px] bg-[#1d120c]/20" />

              <div className="flex items-center gap-1.5">
                <BirdseedIconSvg />
                <div>
                  <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#8c4314]">
                    ALPISTE
                  </div>
                  <div className="font-cartoon text-lg sm:text-2xl text-[#1d120c] tabular-nums leading-none">
                    {hud.seedCount}
                  </div>
                </div>
              </div>

              <div className="hidden sm:block h-8 w-[2px] bg-[#1d120c]/20" />

              <div className="hidden sm:block">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8c4314]">
                  RÉCORD
                </div>
                <div className="font-cartoon text-xl text-[#4f46e5] tabular-nums leading-none">
                  {hud.bestScore}
                </div>
              </div>
            </div>

            {/* Top-Right Compact Utility Buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleToggleFullscreen();
                }}
                aria-label={isFullscreen ? 'Salir de pantalla completa [F]' : 'Pantalla completa [F]'}
                title={isFullscreen ? 'Salir de pantalla completa [F]' : 'Pantalla completa [F]'}
                className="pointer-events-auto cartoon-btn bg-[#fff6dc] w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center"
              >
                <FullscreenSvg isFullscreen={isFullscreen} />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleToggleMute();
                }}
                aria-label={muted ? 'Activar sonido [M]' : 'Silenciar [M]'}
                title={muted ? 'Activar sonido [M]' : 'Silenciar [M]'}
                className="pointer-events-auto cartoon-btn bg-[#fff6dc] w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center"
              >
                <VolumeSvg muted={muted} />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleTogglePause();
                }}
                aria-label="Pausa [P]"
                title="Pausa [P]"
                className="pointer-events-auto cartoon-btn bg-[#ffd426] w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center"
              >
                <PauseSvg />
              </button>
            </div>
          </div>

          {/* Bottom-Right Perimeter: Swipe-ready viewport + ¡Mic, mic! Turbo Button */}
          <div className="flex items-end justify-end">
            {/* "¡Mic, mic!" Turbo Button + Charge Bar */}
            <div className="flex flex-col items-end gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                disabled={!turboReady}
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.inputTurbo();
                }}
                aria-label="Activar turbo ¡Mic, mic! [Shift]"
                className={`pointer-events-auto cartoon-btn rounded-xl sm:rounded-2xl px-4 py-1.5 sm:px-5 sm:py-2.5 flex flex-col items-center min-w-[116px] sm:min-w-[144px] ${
                  hud.turboActive
                    ? 'bg-[#38bdf8] text-[#fff8dc]'
                    : turboReady
                      ? 'bg-[#ffd426] hover:bg-[#facc15] text-[#1d120c]'
                      : 'bg-[#d6ccc2] text-[#57534e] opacity-85 cursor-not-allowed'
                }`}
              >
                <span className="font-cartoon text-xl sm:text-2xl leading-none tracking-wide">
                  {hud.turboActive ? '¡TURBO!' : '¡MIC, MIC!'}
                </span>
                <div className="w-full h-2 bg-[#1d120c]/25 rounded-full overflow-hidden border border-[#1d120c] mt-1">
                  <div
                    ref={turboBarRef}
                    className={`h-full origin-left transition-colors ${
                      hud.turboActive
                        ? 'bg-[#ffffff]'
                        : turboReady
                          ? 'bg-[#22c55e]'
                          : 'bg-[#f97316]'
                    }`}
                    style={{
                      transform: `scaleX(${
                        hud.turboActive ? 1 : Math.min(1, hud.turboCharge / 100)
                      })`,
                    }}
                  />
                </div>
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider mt-0.5">
                  {hud.turboActive
                    ? 'INVENCIBLE'
                    : turboReady
                      ? 'SHIFT / PULSA'
                      : `${hud.turboCharge}%`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {gameState === 'paused' && (
        <div className="fixed inset-0 bg-[#1d120c]/55 flex items-center justify-center p-4 z-30">
          <div className="cartoon-card rounded-3xl p-6 sm:p-8 w-full max-w-sm text-center flex flex-col gap-4">
            <h2 className="font-cartoon text-5xl text-[#ff5c1a] text-stroke-sm">
              PAUSA
            </h2>
            <button
              type="button"
              onClick={handleTogglePause}
              className="cartoon-btn bg-[#22c55e] text-[#fff8dc] font-cartoon text-2xl py-3 rounded-2xl text-stroke-sm"
            >
              SEGUIR CORRIENDO
            </button>
            <button
              type="button"
              onClick={() => handleStart()}
              className="cartoon-btn bg-[#ffd426] text-[#1d120c] font-cartoon text-2xl py-2.5 rounded-2xl"
            >
              REINICIAR
            </button>
            <button
              type="button"
              onClick={handleReturnTitle}
              className="cartoon-btn bg-[#e7e5e4] text-[#1d120c] font-cartoon text-xl py-2 rounded-2xl"
            >
              MENÚ PRINCIPAL
            </button>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {gameState === 'gameover' && runOver && (
        <div className="fixed inset-0 bg-[#1d120c]/60 flex items-center justify-center p-4 z-30">
          <div className="cartoon-card rounded-3xl p-6 sm:p-7 w-full max-w-md text-center flex flex-col gap-4">
            <div>
              {runOver.isNewRecord && (
                <div className="inline-block bg-[#ffd426] border-2 border-[#1d120c] rounded-lg px-3 py-0.5 font-cartoon text-lg text-[#dc2626] mb-1">
                  ¡NUEVO RÉCORD!
                </div>
              )}
              <h2 className="font-cartoon text-5xl text-[#e11d48] text-stroke-sm leading-none">
                ¡ZAS! ¡TRAMPA ACME!
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-[#fef3c7] border-[3px] border-[#1d120c] rounded-2xl p-2.5">
                <div className="text-[11px] font-bold uppercase text-[#8c4314]">
                  PUNTOS
                </div>
                <div className="font-cartoon text-3xl text-[#1d120c] tabular-nums">
                  {runOver.score}
                </div>
              </div>
              <div className="bg-[#fef3c7] border-[3px] border-[#1d120c] rounded-2xl p-2.5">
                <div className="text-[11px] font-bold uppercase text-[#8c4314]">
                  DISTANCIA
                </div>
                <div className="font-cartoon text-3xl text-[#d9480f] tabular-nums">
                  {runOver.distance}m
                </div>
              </div>
              <div className="bg-[#fef3c7] border-[3px] border-[#1d120c] rounded-2xl p-2.5">
                <div className="text-[11px] font-bold uppercase text-[#8c4314]">
                  ALPISTE
                </div>
                <div className="font-cartoon text-3xl text-[#1d120c] tabular-nums">
                  {runOver.seedCount}
                </div>
              </div>
            </div>

            <div className="text-sm font-bold text-[#6c3812] tabular-nums">
              Mejor Récord: <span className="text-[#4f46e5] font-extrabold">{runOver.bestScore} pts</span>
            </div>

            <div className="flex flex-col gap-2.5 mt-1">
              <button
                type="button"
                data-start="true"
                onClick={() => handleStart()}
                className="cartoon-btn bg-[#22c55e] hover:bg-[#16a34a] text-[#fff8dc] font-cartoon text-3xl py-3 rounded-2xl text-stroke-sm"
              >
                ¡OTRA VEZ!
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="cartoon-btn bg-[#ffd426] text-[#1d120c] font-cartoon text-xl py-2.5 rounded-2xl"
              >
                CAMBIAR PERSONAJE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
