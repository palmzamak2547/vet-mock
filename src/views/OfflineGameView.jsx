// ──────────────────────────────────────────────────────────────────
// OfflineGameView — full-page wrapper around the mini-game.
//
// Reachable two ways:
//   1. Auto-suggested when navigator.onLine flips false (banner in App)
//   2. The พักใจ page's game door, search, and /app/game (the footer link
//      went in 5.144.5, when the rest place became the game's one home).
//      Opened from พักใจ, its back control returns there.
//
// Why a separate view (vs. a modal): the game wants the whole screen
// real estate on mobile, and tab away / Escape should restore the
// previous view cleanly. Pinning it to App's view router uses the
// existing back-button and View Transitions plumbing for free.
// ──────────────────────────────────────────────────────────────────
import OfflineGame from '../components/OfflineGame.jsx';
import BackBar from '../components/BackBar.jsx';

export default function OfflineGameView({ goBack, online, backToRest = false }) {
  return (
    <div className="vmx-page" style={{ padding: '0 0 48px' }}>
      <BackBar onBack={goBack} label={backToRest ? 'พักใจ' : 'หน้าแรก'} mochi={false} />
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>เกมลูกไก่หนีเชื้อโรค</h1>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--clr-ink-soft, #7a6f5e)' }}>
          {online
            ? 'กระโดดข้ามเชื้อ Salmonella มูลไก่ และเชื้อรา'
            : 'ตอนนี้ใช้งานออฟไลน์อยู่ ลองเล่นเกมระหว่างรอเน็ตกลับมาก็ได้นะ'}
        </p>
      </div>

      <OfflineGame onClose={goBack} />
    </div>
  );
}
