import React from "react";
import {
  canUseUltima,
  isUgoDomain,
  isUgoJackpot,
  isUgoPair,
  isUgoRest,
  ugoTurns,
  type UgoState,
} from "../lib/game/ugo-cesarini-passives";
import { Glyph } from "./redesign/RisonanzaUI";
const pct = (n: number) => `${n > 0 ? "+" : ""}${n}%`;
export function ugoPassiveStatus(id: string, s: UgoState) {
  if (id === "fortuna") return `${s.luck}% / 100%`;
  if (id === "volonta-ludopatica")
    return `ATK accumulato +${s.attackBonus}%${isUgoJackpot(s) ? " · Jackpot" : ""}`;
  if (id === "scommettitore-nato")
    return s.die
      ? `Dado ${s.die.face} · ATK ${pct(s.die.attack)} · DEF ${pct(s.die.defense)}`
      : "In attesa del primo attacco";
  if (id === "ultima-puntata")
    return s.used
      ? "ESAURITO"
      : canUseUltima(s)
        ? "Disponibile prima della prima azione"
        : "Requisiti da completare";
  return isUgoDomain(s)
    ? `Dominio · ${ugoTurns(s)} turni`
    : isUgoJackpot(s)
      ? `Jackpot · ${ugoTurns(s)} turni`
      : isUgoRest(s)
        ? "Riposo · 1 turno"
        : isUgoPair(s)
          ? `Coppia · ${ugoTurns(s)} turni`
          : `Carica ${s.charge}/2 · verifica 50%`;
}
export function UgoCardBadges({ state: s }: { state: UgoState }) {
  const blocked = isUgoDomain(s) || isUgoJackpot(s) || isUgoRest(s);
  return (
    <div className="rs-ugo-card-badges" role="group" aria-label="Dado e carica del dominio">
      <div className="rs-ugo-die-banner" role="status">
        {s.die ? (
          <>
            <b>DADO {s.die.face}</b>
            <span>
              ATK {pct(s.die.attack)} · DEF {pct(s.die.defense)}
            </span>
            <span>Fortuna {pct(s.die.luckGain)} ottenuta</span>
          </>
        ) : (
          <>
            <b>SCOMMETTITORE NATO</b>
            <span>Dado prima del primo attacco</span>
          </>
        )}
      </div>
      <div
        className="rs-ugo-charge"
        data-blocked={blocked}
        aria-label={`Carica del dominio ${s.charge} su 2`}
      >
        <span aria-hidden="true" data-filled={s.charge >= 1} />
        <span aria-hidden="true" data-filled={s.charge >= 2} />
        <b>{s.charge}/2</b>
        <small>
          {isUgoRest(s)
            ? "COOLDOWN"
            : blocked
              ? "CARICA SOSPESA"
              : "DOMINIO · 50%"}
        </small>
      </div>
    </div>
  );
}
export default function UgoPassivesHUD({
  state: s,
  maxHp,
  hp,
  disabled,
  onUltima,
}: {
  state: UgoState;
  maxHp: number;
  hp: number;
  disabled: boolean;
  onUltima: () => void;
}) {
  const cost = Math.floor(maxHp * 0.4),
    lethal = hp <= cost,
    turns = ugoTurns(s),
    ready = canUseUltima(s);
  const phase = isUgoJackpot(s)
    ? "JACKPOT"
    : isUgoDomain(s)
      ? "DOMINIO APERTO"
      : isUgoRest(s)
        ? "RIPOSO"
        : isUgoPair(s)
          ? "COPPIA VINCENTE"
          : "SCOMMESSA IN CORSO";
  return (
    <section
      className="rs-ugo-hud"
      aria-label="Fortuna e abilità mitiche di Ugo e Cesarini"
    >
      <div className="rs-ugo-live">
        <div>
          <strong>
            Fortuna <b>{s.luck}%</b>
          </strong>
          <div
            className="rs-ugo-luck"
            role="progressbar"
            aria-label="Fortuna"
            aria-valuenow={s.luck}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ transform: `scaleX(${s.luck / 100})` }} />
          </div>
        </div>
        <div>
          <strong>
            ATK accumulato <b>+{s.attackBonus}%</b>
          </strong>
          <p>
            {phase}
            {turns ? ` · ${turns} ${turns === 1 ? "turno" : "turni"}` : ""}
          </p>
        </div>
      </div>
      {s.deathAt > 0 && (
        <p className="rs-ugo-deadline" role="status">
          <Glyph name="sword" size={20} />
          <strong>
            {Math.max(0, s.deathAt - s.turn)}{" "}
            {s.deathAt - s.turn === 1 ? "turno" : "turni"} alla morte
          </strong>
          <span>Sconfiggi il nemico prima dell’inizio del terzo turno.</span>
        </p>
      )}
      {s.curse && (
        <p className="rs-ugo-curse">
          <Glyph name="shield" size={20} />
          Croce · DEF −15% fino alla fine dello scontro
        </p>
      )}
      <div className="rs-ugo-ultima">
        <div className="rs-ugo-ultima-copy">
          <h3>Ultima puntata</h3>
          <p>Una volta per scontro · Prima della prima azione</p>
        </div>
        <ul className="rs-ugo-requirements">
          <li data-met={s.luck >= 60}>
            Fortuna <strong>{s.luck}% / 60%</strong>
          </li>
          <li data-met={s.negatives >= 2}>
            Dadi negativi <strong>{s.negatives} / 2</strong>
          </li>
          <li data-met={s.failedSlots >= 1}>
            Slot senza corrispondenze <strong>{s.failedSlots} / 1</strong>
          </li>
        </ul>
        <div className="rs-ugo-wager">
          <p>
            <b>TESTA · 50%</b>
            <span>
              Costo {cost} HP{lethal ? " · letale con gli HP attuali" : ""}. Se
              sopravvivi: cura 80% e jackpot per 2 turni. Poi sconfitta se il
              nemico vive.
            </span>
          </p>
          <p>
            <b>CROCE · 50%</b>
            <span>
              Fortuna −40%, DEF −15% fino a fine scontro e carica dominio a 0/2.
            </span>
          </p>
        </div>
        <button
          type="button"
          className="rs-ugo-ultima-button"
          data-ready={ready && !disabled}
          data-used={s.used}
          disabled={disabled || !ready}
          onClick={onUltima}
        >
          <svg aria-hidden="true" viewBox="0 0 32 32" width="30" height="30">
            <circle
              cx="16"
              cy="16"
              r="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M11 10h10l-7 13M9 16h14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          <span>
            {s.used
              ? "ESAURITO"
              : ready
                ? "Ultima puntata"
                : "Ultima puntata · bloccata"}
            <small>
              {s.used
                ? "Utilizzata in questo scontro"
                : s.acted
                  ? "Disponibile dal prossimo turno se i requisiti restano validi"
                  : ready
                    ? "RISCHIO TOTALE"
                    : "Completa i tre requisiti"}
            </small>
          </span>
        </button>
      </div>
    </section>
  );
}
