'use client';

import {
  TRAINING_DAMAGE_OPTIONS,
  characterSandboxActions,
  type TrainingDamagePreset,
  type TrainingDummyMode,
  type TrainingSandboxConfig,
} from '@/lib/game/training-sandbox';

interface TrainingSandboxPanelProps {
  cardName: string;
  hasGodotSprites: boolean;
  config: TrainingSandboxConfig;
  busy: boolean;
  over: boolean;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  formLabel?: string;
  onConfigChange: (next: TrainingSandboxConfig) => void;
  onDummyAttackNow: () => void;
  onPlayerAttackNow: () => void;
  onSetPlayerHp: (ratioOrOne: number | '1hp') => void;
  onSetEnemyHp: (ratioOrOne: number | '1hp') => void;
  onResetBattle: () => void;
  onTestPlayerKo: () => void;
  onTestEnemyKo: () => void;
  onRunCharacterAction: (actionId: string) => void;
}

export default function TrainingSandboxPanel({
  cardName,
  hasGodotSprites,
  config,
  busy,
  over,
  playerHp,
  playerMaxHp,
  enemyHp,
  enemyMaxHp,
  formLabel,
  onConfigChange,
  onDummyAttackNow,
  onPlayerAttackNow,
  onSetPlayerHp,
  onSetEnemyHp,
  onResetBattle,
  onTestPlayerKo,
  onTestEnemyKo,
  onRunCharacterAction,
}: TrainingSandboxPanelProps) {
  const charActions = characterSandboxActions(cardName);
  const actionsDisabled = busy || over;

  const setDummyMode = (dummyMode: TrainingDummyMode) => {
    onConfigChange({ ...config, dummyMode });
  };

  const setDamagePreset = (damagePreset: TrainingDamagePreset) => {
    onConfigChange({ ...config, damagePreset });
  };

  const toggleSurvive = () => {
    onConfigChange({ ...config, surviveAtOneHp: !config.surviveAtOneHp });
  };

  const toggleDummyTelegraph = () => {
    onConfigChange({ ...config, dummyTelegraph: !config.dummyTelegraph });
  };

  return (
    <section className="rs-training-lab" aria-label="Laboratorio di prova — Manichino e Animazioni">
      <header className="rs-training-lab-head">
        <div>
          <span className="rs-training-lab-eyebrow">
            LABORATORIO DI PROVA · {hasGodotSprites ? 'ARENA 2D ANIMATA' : 'MODALITÀ CARTE'}
          </span>
          <h2>Controlli Manichino &amp; Prova Animazioni</h2>
        </div>
        <div className="rs-training-lab-meta">
          {formLabel && <span className="rs-training-chip is-gold">Stato: {formLabel}</span>}
          <span className="rs-training-chip">
            Tu: {Math.max(0, playerHp)}/{playerMaxHp} HP
          </span>
          <span className="rs-training-chip">
            Manichino: {Math.max(0, enemyHp).toLocaleString('it-IT')}/{enemyMaxHp.toLocaleString('it-IT')}
          </span>
          <button type="button" className="rs-training-reset" onClick={onResetBattle}>
            ↺ Ripristina scontro
          </button>
        </div>
      </header>

      <div className="rs-training-lab-grid">
        <div className="rs-training-group">
          <div className="rs-training-group-title">
            <strong>Manichino d’allenamento</strong>
            <span>Scegli se resta fermo o risponde per attivare le passive</span>
          </div>

          <div className="rs-training-row" role="group" aria-label="Comportamento del manichino">
            <button
              type="button"
              className="rs-training-btn"
              aria-pressed={config.dummyMode === 'stand'}
              onClick={() => setDummyMode('stand')}
            >
              🪵 Fermo (non attacca)
            </button>
            <button
              type="button"
              className="rs-training-btn"
              aria-pressed={config.dummyMode === 'attack'}
              onClick={() => setDummyMode('attack')}
            >
              ⚔️ Attacca dopo il tuo turno
            </button>
            <button
              type="button"
              className="rs-training-btn is-accent"
              disabled={actionsDisabled}
              onClick={onDummyAttackNow}
            >
              💥 Fatti colpire ora
            </button>
          </div>

          <div className="rs-training-sublabel">Danno inflitto dal manichino</div>
          <div className="rs-training-pills" role="group" aria-label="Danno del manichino">
            {TRAINING_DAMAGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`rs-training-pill${opt.id === 'lethal' ? ' is-danger' : ''}`}
                aria-pressed={config.damagePreset === opt.id}
                onClick={() => setDamagePreset(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="rs-training-row rs-training-safety-row">
            <button
              type="button"
              className="rs-training-pill"
              aria-pressed={config.surviveAtOneHp}
              onClick={toggleSurvive}
            >
              🛡️ Non morire (min 1 HP): {config.surviveAtOneHp ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className="rs-training-pill is-danger"
              aria-pressed={Boolean(config.dummyTelegraph)}
              onClick={toggleDummyTelegraph}
            >
              ⚠️ Carica Letale (×1.5): {config.dummyTelegraph ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="rs-training-group">
          <div className="rs-training-group-title">
            <strong>HP &amp; Animazioni Base</strong>
            <span>Imposta subito le soglie HP o testa le animazioni di attacco e KO</span>
          </div>

          <div className="rs-training-sublabel">Imposta tuoi HP</div>
          <div className="rs-training-pills" role="group" aria-label="Imposta HP del personaggio">
            <button type="button" className="rs-training-pill" disabled={actionsDisabled} onClick={() => onSetPlayerHp(1)}>100%</button>
            <button type="button" className="rs-training-pill" disabled={actionsDisabled} onClick={() => onSetPlayerHp(0.5)}>50%</button>
            <button type="button" className="rs-training-pill" disabled={actionsDisabled} onClick={() => onSetPlayerHp(0.35)}>35%</button>
            <button type="button" className="rs-training-pill" disabled={actionsDisabled} onClick={() => onSetPlayerHp(0.2)}>20%</button>
            <button type="button" className="rs-training-pill" disabled={actionsDisabled} onClick={() => onSetPlayerHp('1hp')}>1 HP</button>
          </div>

          <div className="rs-training-sublabel">HP Manichino &amp; Animazioni universali</div>
          <div className="rs-training-pills" role="group" aria-label="Azioni rapide animazioni">
            <button type="button" className="rs-training-pill" disabled={actionsDisabled} onClick={() => onSetEnemyHp(1)}>Manichino 100k</button>
            <button type="button" className="rs-training-pill" disabled={actionsDisabled} onClick={() => onSetEnemyHp(0.3)}>Manichino 30%</button>
            <button type="button" className="rs-training-pill" disabled={actionsDisabled} onClick={() => onSetEnemyHp('1hp')}>Manichino 1 HP</button>
            <button type="button" className="rs-training-pill is-gold" disabled={actionsDisabled} onClick={onPlayerAttackNow}>⚔️ Attacco normale</button>
            <button type="button" className="rs-training-pill is-danger" disabled={actionsDisabled} onClick={onTestPlayerKo}>💀 Prova KO tu</button>
            <button type="button" className="rs-training-pill is-gold" disabled={actionsDisabled} onClick={onTestEnemyKo}>🏆 Prova KO manichino</button>
          </div>
        </div>
      </div>

      {charActions.length > 0 && (
        <div className="rs-training-char-actions">
          <div className="rs-training-group-title">
            <strong>Passive, Forme &amp; Trasformazioni — {cardName}</strong>
            <span>Attiva subito ogni passiva, trasformazione o animazione dedicata senza attendere i turni</span>
          </div>
          <div className="rs-training-action-cards">
            {charActions.map((act) => (
              <button
                key={act.id}
                type="button"
                className={`rs-training-action-card tone-${act.tone}`}
                disabled={actionsDisabled}
                onClick={() => onRunCharacterAction(act.id)}
              >
                <strong>{act.label}</strong>
                <span>{act.detail}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
