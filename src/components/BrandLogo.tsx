interface BrandLogoProps {
  size?: 'sm' | 'md';
  showLabel?: boolean;
}

export function BrandLogo({ size = 'sm', showLabel = true }: BrandLogoProps) {
  const boxClass = size === 'md' ? 'w-10 h-10 rounded-md' : 'w-8 h-8 rounded';
  const svgSize = size === 'md' ? 22 : 18;

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`${boxClass} bg-crimson-tint border border-crimson/40 flex items-center justify-center shrink-0`}
      >
        <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 7L12 3L20 7L12 11L4 7Z"
            stroke="#E53945"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M4 12L12 16L20 12"
            stroke="#F1F5F9"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4 17L12 21L20 17"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {showLabel && (
        <div className="truncate">
          <span
            className={`font-headline ${
              size === 'md' ? 'text-headline-md' : 'text-title-sm'
            } text-on-surface block leading-tight`}
          >
            TaskWise AI
          </span>
          <span className="font-label text-label-sm text-on-surface-muted block">
            Academic Productivity
          </span>
        </div>
      )}
    </div>
  );
}
