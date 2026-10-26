'use client';

import './game-loading.css';

/** Only shown while real work is pending: no simulated progress or minimum delay. */
export default function GameLoading({ unavailable = false, waitingForSave = false, onRetry }: { unavailable?: boolean; waitingForSave?: boolean; onRetry?: () => void }) {
  return <main className="rs-loading" aria-busy={!unavailable}>
    <div className="rs-loading-emblem" data-error={unavailable} aria-hidden="true"><span /><span /><b>✧</b></div>
    <div role={unavailable ? 'alert' : 'status'}>
      <h1>{unavailable ? 'Il rifugio non è ancora pronto.' : 'Il tuo mondo prende forma.'}</h1>
      <p>{unavailable ? 'Impossibile aprire il salvataggio in sicurezza. Riprova con un browser aggiornato.' : waitingForSave ? 'Apertura del salvataggio. Se il gioco è aperto in un’altra scheda, chiudila per continuare qui.' : 'Stiamo preparando il rifugio degli Amici.'}</p>
    </div>
    {unavailable && <button type="button" onClick={() => onRetry ? onRetry() : window.location.reload()}>Riprova il caricamento</button>}
    <span className="rs-loading-signature">CardGameAmici</span>
  </main>;
}
