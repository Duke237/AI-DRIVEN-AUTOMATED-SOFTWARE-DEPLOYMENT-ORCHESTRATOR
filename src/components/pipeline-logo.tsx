export function PipelineLogo({ className = "h-8 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 32" className={`${className} text-foreground`}>
      <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M2 16 H10" />
        <path d="M18 16 H24" strokeDasharray="2 2" />
        <path d="M32 16 H38" />
        <rect x="10" y="12" width="8" height="8" rx="1.5" />
        <rect x="24" y="12" width="8" height="8" rx="1.5" fill="var(--accent)" stroke="var(--accent)" />
        <path d="M14 15.4c-.9 0-1.5.6-1.5 1.4 0 .6.4 1.1 1 1.3v.6h1v-.6c.6-.2 1-.7 1-1.3 0-.8-.6-1.4-1.5-1.4Z" fill="currentColor" stroke="none" />
        <circle cx="28" cy="16" r="1.6" fill="var(--background)" stroke="var(--background)" />
      </g>
    </svg>
  );
}
