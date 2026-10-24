'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { MAX_BACKUP_BYTES, validateBackup } from '@/lib/backup';
import type { GameSaveV1 } from '@/lib/save';
import type { ImportResult } from '@/lib/storage';
import { useGame } from './GameProvider';

const IMPORT_ERRORS: Record<Extract<ImportResult, { ok: false }>['reason'], string> = {
  invalid: 'Il file è incompleto o contiene dati non validi. Nessun salvataggio modificato.',
  unsupported: 'Versione del backup non supportata. Seleziona un backup creato da questo sito.',
  'too-large': 'Il backup supera il limite di 1 MB.',
  unavailable: 'Salvataggio locale non accessibile. Ricarica la pagina per riprovare.',
  conflict: 'Il salvataggio è cambiato in un’altra scheda. Ricarica prima di importare.',
  'current-invalid': 'Il salvataggio corrente è incompleto o non valido. L’importazione è bloccata per conservarlo.',
  'recovery-failed': 'Impossibile conservare la copia di recupero. Il salvataggio corrente non è stato sostituito.',
  'write-failed': 'Importazione non riuscita. Il salvataggio corrente resta invariato e la copia precedente è disponibile.',
  'unsaved-changes': 'Ci sono progressi non salvati. L’importazione è bloccata per evitare di perderli.',
};

export default function SaveTools({ appearance = 'legacy' }: { appearance?: 'legacy' | 'risonanza' }) {
  const game = useGame();
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<{ raw: string; name: string; save: GameSaveV1 } | null>(null);
  const [reading, setReading] = useState(false);
  const readId = useRef(0);
  useEffect(() => () => { readId.current++; }, []);

  function download(recovery = false) {
    const result = recovery ? game.exportRecovery() : game.exportBackup();
    if (!result.ok) {
      setMessage(recovery
        ? 'Nessuna copia precedente accessibile. La copia viene creata prima di ogni importazione.'
        : result.reason === 'conflict'
          ? 'Il salvataggio è cambiato in un’altra scheda. Ricarica la pagina prima di esportare.'
          : 'Backup non disponibile: impossibile leggere un salvataggio valido. Ricarica la pagina per riprovare.');
      return;
    }
    let url: string | undefined;
    const link = document.createElement('a');
    try {
      url = URL.createObjectURL(new Blob([result.raw], { type: 'application/json' }));
      link.href = url;
      link.download = `cardgameamici-${recovery ? 'recupero' : 'backup'}-${new Date().toISOString().replace(/:/g, '-')}.json`;
      document.body.appendChild(link);
      link.click();
      setMessage(recovery ? 'Download della copia precedente avviato. Puoi reimportarla per ripristinarla.' : 'Download avviato. Conserva il file per recuperare il tuo ultimo salvataggio.');
    } catch {
      setMessage('Impossibile avviare il download. Riprova da questo browser.');
    } finally {
      link.remove();
      if (url) {
        const downloadUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      }
    }
  }

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    const id = ++readId.current;
    setPending(null);
    setMessage('');
    setReading(false);
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) { setMessage(IMPORT_ERRORS['too-large']); return; }
    setReading(true);
    try {
      const raw = await file.text();
      if (id !== readId.current) return;
      const result = validateBackup(raw);
      if (!result.ok) setMessage(IMPORT_ERRORS[result.reason]);
      else setPending({ raw, name: file.name, save: result.save });
    } catch {
      if (id === readId.current) setMessage('Impossibile leggere il file selezionato. Nessun salvataggio modificato.');
    } finally {
      if (id === readId.current) setReading(false);
    }
  }

  function confirmImport() {
    if (!pending) return;
    const result = game.importBackup(pending.raw);
    if (!result.ok) setMessage(IMPORT_ERRORS[result.reason]);
  }

  const premium = appearance === 'risonanza';
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (premium && window.location.hash === '#save-tools') {
      sectionRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }, [premium]);
  return (
    <section ref={sectionRef} id="save-tools" className={premium ? 'rs-save-tools' : 'save-backup'} aria-label="Backup del salvataggio">
      {premium && <header className="rs-save-heading"><h2>Backup del salvataggio</h2><p>Conserva i tuoi progressi anche in un file sul tuo dispositivo.</p></header>}
      <div className={premium ? 'rs-save-layout' : undefined}>
        <div className={premium ? 'rs-save-export' : undefined}>
          {premium && <h3>Conserva una copia</h3>}
          <p id="backup-description">Scarica una copia dell’ultimo salvataggio su questo dispositivo. I progressi non salvati sono esclusi. Il salvataggio non viene modificato.</p>
          <button type="button" className={premium ? 'rs-action' : undefined} onClick={() => download()} aria-describedby="backup-description"><span>{premium ? 'Scarica backup' : '💾 Scarica backup'}</span></button>
        </div>
        <div className={premium ? 'rs-save-import' : undefined}>
          {premium && <h3>Riprendi da un backup</h3>}
          <label htmlFor="backup-file">Importa un backup JSON (massimo 1 MB)</label>
          <input id="backup-file" type="file" accept=".json,application/json" onChange={selectFile} />
          {reading && <p role="status">Lettura del backup…</p>}
          {pending && <div className={premium ? 'rs-save-confirm' : 'panel-stats'} role="region" aria-label="Conferma importazione">
            <p className={premium ? 'rs-save-filename' : undefined}>{pending.name}: livello {pending.save.player.level}, {pending.save.currency.fragments} Fragment, {Object.keys(pending.save.collection).length} carte.</p>
            <p>Il salvataggio corrente sarà sostituito. Prima verrà conservata una copia locale recuperabile tramite “Scarica copia precedente”.</p>
            <div className={premium ? 'rs-save-confirm-actions' : undefined}>
              <button type="button" onClick={confirmImport} disabled={!game.saving}>Importa e sostituisci il salvataggio</button>{' '}
              <button type="button" onClick={() => { setPending(null); setMessage('Importazione annullata. Il salvataggio non è stato modificato.'); }}>Annulla importazione</button>
            </div>
            {!game.saving && <p>L’importazione è bloccata finché il salvataggio locale non è disponibile.</p>}
          </div>}
        </div>
        <div className={premium ? 'rs-save-recovery' : undefined}>
          <div>{premium && <h3>Copia precedente</h3>}
            <p>Dopo un’importazione puoi scaricare la copia precedente anche dopo aver ricaricato la pagina. Conserva anche un file sul tuo dispositivo: cancellare i dati del browser elimina le copie locali.</p>
          </div>
          <button type="button" onClick={() => download(true)}>Scarica copia precedente</button>
        </div>
      </div>
      <p role="status" className={premium && message ? 'rs-save-message' : undefined}>{message}</p>
    </section>
  );
}
