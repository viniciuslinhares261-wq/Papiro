export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Logotipo do Papiro: um rolo de papiro" className="inline-block">
      <rect x="10" y="12" width="40" height="40" rx="4" fill="#f1e8d0" stroke="#1f5c4a" strokeWidth="3" />
      <path d="M18 24h24M18 32h24M18 40h16" stroke="#2b2118" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="50" cy="32" rx="6" ry="20" fill="#faf5e9" stroke="#c9962b" strokeWidth="3" />
    </svg>
  );
}
