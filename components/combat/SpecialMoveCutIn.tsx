'use client';

export interface SpecialCutInState {
  kind: 'signature' | 'ultimate';
  side: 'player' | 'enemy';
  durationMs: number;
  name: string;
  moveName: string;
  calloutHeadline: string;
  icon: string;
  accentColor: string;
  portraitUrl: string;
  videoUrl?: string;
}

export default function SpecialMoveCutIn({
  cutIn,
  muted,
}: {
  cutIn: SpecialCutInState | null;
  muted: boolean;
}) {
  if (!cutIn) return null;

  const isUltimate = cutIn.kind === 'ultimate';

  return (
    <div
      className={`rs-ult-cutin is-${cutIn.kind} is-side-${cutIn.side}`}
      data-special-kind={cutIn.kind}
      data-special-side={cutIn.side}
      style={{
        ['--ult-accent' as string]: cutIn.accentColor,
        ['--special-dur' as string]: `${cutIn.durationMs}ms`,
      }}
    >
      {cutIn.videoUrl ? (
        <video
          className="rs-cutscene-video"
          src={cutIn.videoUrl}
          autoPlay
          muted={muted}
          playsInline
        />
      ) : (
        <>
          <div className="rs-ult-cutin-flash" aria-hidden="true" />
          <div className="rs-comic-burst" aria-hidden="true">
            <svg
              className="rs-comic-burst-svg"
              viewBox="0 0 420 420"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="rsBurstFillSig" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ef233c" />
                  <stop offset="56%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#ffd166" />
                </linearGradient>
                <linearGradient id="rsBurstFillUlt" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#b91c1c" />
                  <stop offset="42%" stopColor="#ef4444" />
                  <stop offset="78%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#fff3b0" />
                </linearGradient>
              </defs>
              {isUltimate && (
                <polygon
                  className="rs-comic-burst-outer"
                  points="0,0 296,8 228,80 412,96 276,178 408,248 250,286 352,374 0,418"
                  fill="#ffe599"
                  stroke="#0c0805"
                  strokeWidth="12"
                  strokeLinejoin="miter"
                />
              )}
              <polygon
                className="rs-comic-burst-main"
                points={
                  isUltimate
                    ? '0,10 264,22 198,90 384,112 246,188 372,254 222,292 308,366 0,404'
                    : '0,18 242,32 178,104 344,126 218,196 322,256 188,292 248,354 0,388'
                }
                fill={isUltimate ? 'url(#rsBurstFillUlt)' : 'url(#rsBurstFillSig)'}
                stroke="#0c0805"
                strokeWidth="11"
                strokeLinejoin="miter"
              />
              <polyline
                className="rs-comic-burst-rim"
                points={
                  isUltimate
                    ? '12,26 244,36 182,94 352,116 228,188 340,250 206,284 282,350 12,386'
                    : '12,32 224,44 164,108 314,130 200,196 294,250 172,284 224,338 12,370'
                }
                fill="none"
                stroke="#fff8dc"
                strokeWidth="4.5"
                strokeOpacity="0.88"
              />
            </svg>
            <div className="rs-comic-burst-content">
              <span className="rs-comic-burst-headline">
                {cutIn.calloutHeadline.split('\n').map((line, i) => (
                  <span key={i} className="rs-comic-burst-line">{line}</span>
                ))}
              </span>
              <strong className="rs-comic-burst-move">
                <span className="rs-comic-burst-icon">{cutIn.icon}</span>
                <span>{cutIn.moveName}</span>
              </strong>
              <div className="rs-comic-burst-meter" aria-hidden="true"><span /></div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
