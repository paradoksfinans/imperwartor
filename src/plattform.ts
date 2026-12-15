/**
 * Anbindung an die Social-Reward-Plattform.
 *
 * Laeuft das Spiel in der Social-Reward-App (iframe), meldet es neue Erfolge,
 * erfuellte Zielvorgaben und gewonnene Partien als Belohnungs-Anfragen. Wie
 * viele SRC es dafuer gibt, entscheidet allein der Server (Admin -> Spiele ->
 * Belohnungsregeln). Die Staerke des eigenen Reiches geht an die Rangliste.
 *
 * Wird das Spiel direkt geoeffnet (GitHub Pages, Datei), ist die Plattform aus
 * und alle Funktionen hier tun nichts.
 */

import { init, type SocialRewardClient } from './vendor/social-reward-sdk/index.js';
import type { GameState } from './core/types';
import { powerScore } from './core/rules';

// Only accept the Social Reward host app (web, iOS, Android); the local dev host only when the game itself runs locally.
const HOST_ORIGINS: string[] = ['https://play.socialrewardcoin.com', 'capacitor://localhost', 'https://localhost'].concat(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? ['http://localhost:5173'] : []);
let sr: SocialRewardClient | null = null;
let melden: (text: string) => void = () => {};

const verbunden = (): SocialRewardClient | null => (sr && sr.connected ? sr : null);

/** Stand beim letzten Pruefen, um Neues zu erkennen. */
interface Stand {
  partie: string;
  erfolge: Set<string>;
  vorgaben: Set<string>;
  status: GameState['status'];
}
let basis: Stand | null = null;

function stand(s: GameState): Stand {
  return {
    partie: partie(s),
    erfolge: new Set(s.achievements.map((a) => a.id)),
    vorgaben: new Set((s.missions ?? []).filter((m) => m.erledigt).map((m) => m.id)),
    status: s.status,
  };
}

/** Eindeutig je Partie: dieselbe Meldung (Neuladen, Netzfehler) zaehlt nur einmal. */
function partie(s: GameState): string {
  return `${s.scenarioId}-${s.seed}-${s.playerCountryId}`;
}

function belohnung(regel: string, schluessel: string, punkte?: number): void {
  const c = verbunden();
  if (!c) return;
  const key = `iw-${schluessel}`.replace(/[^A-Za-z0-9_.:-]/g, '_').slice(0, 80);
  c.claimReward(regel, { key, score: punkte })
    .then((r) => { if (r.granted > 0 && !r.replayed) melden(`+${r.granted} SRC`); })
    .catch(() => {}); // Tageslimit, Abklingzeit usw. sind normal
}

/**
 * Bei jedem Zeichnen aufrufen: meldet, was seit dem
 * letzten Aufruf neu ist. Eine neu begonnene oder geladene Partie wird nur
 * vermerkt - was sie schon mitbringt, zaehlt nicht.
 */
export function plattformPruefen(s: GameState): void {
  if (!verbunden()) return;
  const vorher = basis;
  basis = stand(s);
  if (!vorher || vorher.partie !== basis.partie || s.sandbox) return;
  const p = basis.partie;
  for (const a of s.achievements) {
    if (!vorher.erfolge.has(a.id)) belohnung('achievement', `a-${p}-${a.id}`);
  }
  for (const m of s.missions ?? []) {
    if (m.erledigt && !vorher.vorgaben.has(m.id)) belohnung('mission_complete', `m-${p}-${m.id}`);
  }
  if (vorher.status === 'playing' && s.status === 'victory') {
    belohnung('game_won', `v-${p}`, s.turn);
    rangliste(s, true);
  } else rangliste(s);
}

let letzteMeldung = 0;
/** Staerke des Reiches an die Rangliste (hoechstens alle 2 Minuten, bei Sieg sofort). */
export function rangliste(s: GameState, sofort = false): void {
  const c = verbunden();
  if (!c || s.sandbox || (!sofort && Date.now() - letzteMeldung < 120_000)) return;
  letzteMeldung = Date.now();
  let wert = 0;
  try { wert = Math.round(powerScore(s, s.playerCountryId)); } catch { return; }
  if (wert > 0) c.submitScore(wert).catch(() => { letzteMeldung = 0; });
}

/** Einmal beim Start aufrufen. `meldung` zeigt einen kurzen Hinweis im Spiel an. */
export async function plattformStarten(meldung: (text: string) => void): Promise<void> {
  melden = meldung;
  try {
    sr = await init({ timeout: 3000, hostOrigins: HOST_ORIGINS });
  } catch {
    sr = null;
    return;
  }
  if (!sr.connected) return;
  document.documentElement.classList.add('in-platform');
  sr.ready();
}
