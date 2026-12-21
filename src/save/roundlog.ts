import { getCard } from '../sim/round';
import { getStampDef } from '../sim/stamps';
import type { RoundLogEntry } from './types';

const cardName = (id: string) => { try { return getCard(id).name; } catch { return id; } };
const stampName = (id: string) => { try { return getStampDef(id).name; } catch { return id; } };

/** The Round log as plain text, for the Copy button (balancing pass: paste a play-test's numbers into a report). */
export function roundLogText(log: readonly RoundLogEntry[]): string {
  if (!log.length) return 'No rounds finished yet.';
  return log.map((r) => {
    const head = `${r.at.slice(0, 16).replace('T', ' ')} · ${r.courier} A${r.ascension}${r.relaxed ? ' (relaxed)' : ''} · seed ${r.seed} · ${r.ended} · score ${r.score}`;
    const days = r.days.map((d) => `  Day ${d.day} ${cardName(d.card)}: ${d.goodwill === undefined ? `stars ${d.warmth}/${d.target}` : `warmth ${d.warmth}/${d.target}`} ${d.met ? 'met' : 'missed'}, coins +${d.coins}${d.goodwill === undefined ? `${d.extra ? `, sunset +${d.extra}★` : ''}${d.lost ? `, lost ${d.lost}★` : ''}` : `, Goodwill ${d.goodwill >= 0 ? '+' : ''}${d.goodwill}`}, broken ${d.broken}, late mail left ${d.leftover}`);
    return [head, ...days, `  Book: ${r.stamps.map(stampName).join(', ') || '(empty)'}`].join('\n');
  }).join('\n\n');
}
