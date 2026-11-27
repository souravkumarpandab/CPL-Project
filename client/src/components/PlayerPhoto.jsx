import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'lucide-react';
import { getPhotoCandidates } from '../utils/photo';

export default function PlayerPhoto({
  photoUrl,
  photoCached = false,
  name,
  serialNo,
  faceCx,
  faceCy,
  faceZoom,
  fitMode = 'contain',
  className = '',
  imgClassName = '',
  large = false,
}) {
  const candidates = useMemo(
    () => getPhotoCandidates(photoUrl, { cached: photoCached, large }),
    [photoUrl, photoCached, large]
  );
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setAttemptIndex(0);
    setLoaded(false);
  }, [photoUrl]);

  const currentSrc = candidates[attemptIndex] || null;
  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const cx = Number.isFinite(faceCx) ? faceCx : 50;
  const cy = Number.isFinite(faceCy) ? faceCy : 22;
  const zoom = Number.isFinite(faceZoom) && faceZoom > 1 ? faceZoom : 1;
  const isCover = fitMode === 'cover' || zoom > 1;
  const computedObjectClass =
    imgClassName || (isCover ? 'object-cover' : 'object-contain object-center');

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-b from-stadium-800 to-stadium-950 ${className}`}
    >
      {/* Ambient blurred fill layer when fitting whole photo */}
      {currentSrc && loaded && !isCover && (
        <img
          src={currentSrc}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
        />
      )}

      {/* Main foreground photo */}
      {currentSrc ? (
        <img
          key={currentSrc}
          src={currentSrc}
          alt={name || 'Player'}
          loading={large ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (attemptIndex + 1 < candidates.length) {
              setAttemptIndex((i) => i + 1);
            } else {
              setAttemptIndex(candidates.length);
            }
          }}
          style={
            isCover
              ? {
                  objectPosition: `${cx}% ${cy}%`,
                  transformOrigin: `${cx}% ${cy}%`,
                  transform: `scale(${zoom})`,
                }
              : undefined
          }
          className={`relative z-10 h-full w-full transition-opacity duration-500 ${computedObjectClass} ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : null}

      {(!currentSrc || !loaded) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-br from-stadium-800 via-stadium-900 to-stadium-950 text-slate-300">
          {currentSrc && !loaded ? (
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-gold-400/30 border-t-gold-400" />
          ) : (
            <>
              <div
                className={`flex items-center justify-center rounded-full border-2 border-gold-400/40 bg-stadium-950/70 font-display font-bold text-gold-300 ${
                  large ? 'h-28 w-28 text-5xl' : 'h-12 w-12 text-lg'
                }`}
              >
                {initials || <User className={large ? 'h-12 w-12' : 'h-5 w-5'} />}
              </div>
              {large && serialNo && (
                <span className="mt-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
                  {serialNo}
                </span>
              )}
              {large && currentSrc === null && photoUrl && (
                <span className="mt-2 max-w-xs px-4 text-center text-[11px] text-amber-300/90">
                  Google Drive photo requires public link sharing or sign-in
                </span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
