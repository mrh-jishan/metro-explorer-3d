/** Metro Explorer mark: an isometric city block with a metro route crossing it. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="lg-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ff6a4d" />
          <stop offset="1" stop-color="#c8302a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#lg-bg)" />
      {/* isometric block: top, left and right faces */}
      <path d="M32 12 L52 23.5 L32 35 L12 23.5 Z" fill="#ffffff" />
      <path d="M12 23.5 L32 35 L32 54 L12 42.5 Z" fill="#ffd9cf" />
      <path d="M52 23.5 L32 35 L32 54 L52 42.5 Z" fill="#ffb9a8" />
      {/* metro route on the top face, with a station and a train dot */}
      <path d="M17 23.5 C 24 19, 30 31, 38 27 S 47 21, 48 23" fill="none" stroke="#1d2a2f" stroke-width="3.2" stroke-linecap="round" />
      <circle cx="27.5" cy="26" r="3.3" fill="#ffffff" stroke="#1d2a2f" stroke-width="2.2" />
      <circle cx="42" cy="24.6" r="2.4" fill="#f6c744" />
      {/* window rows on the side faces */}
      <path d="M16 31 L28 38 M16 36 L28 43 M36 38 L48 31 M36 43 L48 36" stroke="#ffffff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round" />
    </svg>
  );
}

/**
 * The full logo as one image (mark + outlined wordmark, public/logo.svg); the
 * name is its alt text. Phones get the mark alone.
 */
export function Logo() {
  return (
    <picture class="logo">
      <source media="(max-width: 720px)" srcSet="/logo-mark.svg" width={34} height={39} />
      <img src="/logo.svg" alt="Metro Explorer 3D" width={188} height={39} decoding="async" />
    </picture>
  );
}
