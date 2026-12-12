import React from "react";

const NotionLogo = () => (
  <svg viewBox="0 0 40 40" className="h-[52%] w-[52%]" fill="none" aria-hidden="true">
    <rect x="5" y="4" width="30" height="32" rx="4" stroke="#111" strokeWidth="3" />
    <path d="M14 29V12l12 17V12" stroke="#111" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SentryLogo = () => (
  <svg viewBox="0 0 40 40" className="h-[50%] w-[50%]" fill="none" stroke="#3b2f63" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
    <path d="M6 31c0-10 6-17 14-17" />
    <path d="M13 31c0-6 3-10 7-10" />
    <path d="M20 14c8 0 14 7 14 17" />
    <path d="M27 31c0-6-3-10-7-10" opacity="0" />
  </svg>
);

const GitHubLogo = () => (
  <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" fill="#111" aria-hidden="true">
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

const GitLabLogo = () => (
  <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
    <polygon points="12,21.5 2.5,14.5 5.2,5.5 8,13 16,13 18.8,5.5 21.5,14.5" fill="#e24329" />
    <polygon points="12,21.5 8,13 16,13" fill="#fc6d26" />
    <polygon points="2.5,14.5 8,13 12,21.5" fill="#fca326" />
    <polygon points="21.5,14.5 16,13 12,21.5" fill="#fca326" />
  </svg>
);

const BoltLogo = () => (
  <svg viewBox="0 0 24 24" className="h-[50%] w-[50%]" aria-hidden="true">
    <path d="M13.5 1.5 4 14h7l-1 8.5L20 10h-7z" fill="#3ecf8e" />
  </svg>
);

const TriangleLogo = () => (
  <svg viewBox="0 0 24 24" className="h-[42%] w-[42%]" aria-hidden="true">
    <path d="M12 3 23 21H1z" fill="#111827" />
  </svg>
);

const OpenAILogo = () => (
  <svg viewBox="0 0 40 40" className="h-[56%] w-[56%]" fill="none" stroke="#111" strokeWidth="2.2" aria-hidden="true">
    {[0, 60, 120, 180, 240, 300].map((deg) => (
      <rect
        key={deg}
        x="13.5"
        y="4"
        width="13"
        height="17"
        rx="6.5"
        transform={`rotate(${deg} 20 20)`}
      />
    ))}
  </svg>
);

const CubeLogo = () => (
  <svg viewBox="0 0 40 40" className="h-[50%] w-[50%]" fill="none" stroke="#d4d4d4" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 5 33 12.5v15L20 35 7 27.5v-15z" />
    <path d="M7 12.5 20 20l13-7.5M20 20v15" />
  </svg>
);

const RailwayLogo = () => (
  <svg viewBox="0 0 40 40" className="h-[52%] w-[52%]" aria-hidden="true">
    <defs>
      <clipPath id="rw-clip"><circle cx="20" cy="20" r="15" /></clipPath>
    </defs>
    <circle cx="20" cy="20" r="15" fill="#111" />
    <g clipPath="url(#rw-clip)" stroke="#fff" strokeWidth="2">
      <path d="M3 17h34M3 22h34M3 27h34M3 32h34" />
    </g>
    <path d="M10 14c5-5 14-5 20 0" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
  </svg>
);

const TILES = [
  null, { name: "GitHub", Icon: GitHubLogo }, null, { name: "GitLab", Icon: GitLabLogo }, null,
  { name: "OpenAI", Icon: OpenAILogo }, null, { name: "Supabase", Icon: BoltLogo }, null, { name: "Vercel", Icon: TriangleLogo },
  null, { name: "Railway", Icon: RailwayLogo }, null, { name: "Notion", Icon: NotionLogo }, null,
  { name: "Sentry", Icon: SentryLogo, dim: true }, null, { name: "AI Models", Icon: OpenAILogo }, null, { name: "Development", Icon: CubeLogo },
];

const Tile = ({ tile, index }) => {
  const delay = `${(index % 5) * 0.25 + Math.floor(index / 5) * 0.15}s`;
  if (!tile) {
    return (
      <div
        className="aspect-square rounded-[18%] border border-white/5 bg-[#111112]"
        aria-hidden="true"
      />
    );
  }
  const { Icon, name, dim } = tile;
  return (
    <div
      role="img"
      aria-label={name}
      className={`logo-tile flex aspect-square items-center justify-center rounded-[18%] ${
        dim ? "bg-[#ececec]" : "bg-white"
      }`}
      style={{
        animationDelay: delay,
      }}
    >
      <Icon />
    </div>
  );
};

export default function AgentWorkplaceSection() {
  return (
    <section className="w-full bg-[#0b0b0c] text-white">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif&display=swap');
      `}</style>

      <div
        className="grid max-w-340 grid-cols-1 items-center gap-14 px-6 py-20 sm:px-10 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-20 lg:px-36 lg:py-25 xl:gap-28"
        style={{ fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}
      >
        {/* Copy */}
        <div className="mx-auto max-w-120 text-center lg:text-left">
          <h2
            className="text-[42px] leading-[0.98] tracking-[-0.02em] sm:text-6xl lg:text-[56px] xl:text-[62px] font-serif"
          >
            Everything your AI engineer needs to ship better code
          </h2>
          <p className="mt-6 max-w-92.5 text-[13px] leading-[1.6] text-neutral-400 sm:text-sm text-center lg:text-left">
            From understanding repositories and planning changes to writing code, running tests, and creating pull requests, Qelvian brings the entire software engineering workflow together.
          </p>
        </div>

        {/* Logo grid */}
        <div className="mx-auto w-full max-w-95 sm:max-w-110 lg:mx-0 lg:max-w-none">
          <div className="grid grid-cols-5 gap-2.5 sm:gap-3.5 lg:gap-3.5">
            {TILES.map((tile, i) => (
              <Tile key={i} tile={tile} index={i} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}