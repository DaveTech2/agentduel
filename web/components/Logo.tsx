/**
 * Animated AgentDuel mark: two blades swing in, clash in the middle with a spark,
 * and settle crossed. Loops every few seconds. Pure SVG + CSS, no JS.
 */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo-mark relative inline-grid place-items-center" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 32 32" width={size} height={size}>
        <rect x="1" y="1" width="30" height="30" rx="9" className="logo-bg" />
        <g className="logo-blade logo-blade-a">
          <path d="M9 23 L22 10" />
          <path d="M8 21 L11 24" />
        </g>
        <g className="logo-blade logo-blade-b">
          <path d="M23 23 L10 10" />
          <path d="M21 24 L24 21" />
        </g>
        <circle cx="16" cy="16.5" r="3" className="logo-spark" />
      </svg>
    </span>
  )
}
