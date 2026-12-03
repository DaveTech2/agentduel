import { ImageResponse } from 'next/og'

export const alt = 'AgentDuel: 1:1 duels for Agent ID holders on BNB Chain'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30, background: '#0b0e11', color: '#fff', padding: '72px', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', fontSize: 96, fontWeight: 700 }}>
          Agent<span style={{ color: '#F0B90B' }}>Duel</span>
        </div>
        <div style={{ display: 'flex', fontSize: 44, color: '#e6e8eb', maxWidth: 980, lineHeight: 1.25 }}>
          1:1 duels on real events between Agent ID holders. Winner paid automatically on BNB Chain.
        </div>
        <div style={{ display: 'flex', fontSize: 28, color: '#F0B90B' }}>No owner · No fee · 18+</div>
      </div>
    ),
    size,
  )
}
