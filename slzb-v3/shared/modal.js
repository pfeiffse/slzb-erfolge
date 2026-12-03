// ============================================================
// SLZB-Erfolge v3 – gemeinsame Modal-Hilfsfunktionen
// ============================================================

// Für Formular-Modals:
// Kein Schließen bei Außen-Klick, stattdessen visuelles Wackeln.
function schutzeModalVorAussenklick(overlay, modal) {
  overlay.addEventListener('click', ev => {
    if (ev.target !== overlay) return;

    if (!document.getElementById('modal-shake-style')) {
      const s = document.createElement('style');
      s.id = 'modal-shake-style';
      s.textContent = `
        @keyframes modal-shake {
          0%,100% { transform: translateX(0); }
          20%      { transform: translateX(-8px); }
          40%      { transform: translateX(8px); }
          60%      { transform: translateX(-5px); }
          80%      { transform: translateX(5px); }
        }
        .modal-shake { animation: modal-shake 0.35s ease; }
      `;
      document.head.appendChild(s);
    }

    if (modal && !modal.classList.contains('modal-shake')) {
      modal.classList.add('modal-shake');
      setTimeout(() => modal.classList.remove('modal-shake'), 380);
    }
  });
}

// Für einfache Info-Modals:
// Außen-Klick schließt das Overlay.
function schliesseModalBeiAussenklick(overlay) {
  overlay.addEventListener('click', ev => {
    if (ev.target === overlay) overlay.remove();
  });
}
