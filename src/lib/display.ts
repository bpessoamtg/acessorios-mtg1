import { compareFiada } from './inventory';

// Como se mostram cestas, notas e datas no Histórico e no Procurar (validado
// pelo Bruno a 05/11/2026: fiada primeiro, cesta curta, quantidade em destaque).

/** "MTG1_CB245" → "CB245". Palete, Caixa, Lote e Solo ficam como estão. */
export const shortCesta = (cesta: string | null | undefined): string =>
  (cesta || '').replace(/^MTG1_/i, '');

/**
 * As notas que o picking escreve, "MESCLAPRUMADA W45 (app de picking)", ficam
 * "Picking · MESCLAPRUMADA W45". As outras ficam como foram escritas.
 */
export const shortNote = (notas: string | null | undefined): string => {
  const n = (notas || '').trim();
  const m = n.match(/^(.*?)\s*\(app de picking\)$/i);
  if (!m) return n;
  return m[1] ? `Picking · ${m[1]}` : 'Picking';
};

export type Tipo = 'entrada' | 'saida' | 'transferencia' | 'estorno' | string;

/** O número grande do cartão: +49 numa entrada, −99 numa saída, 15 nas outras. */
export const signedQty = (tipo: Tipo, quantidade: number): string =>
  tipo === 'entrada' ? `+${quantidade}` : tipo === 'saida' ? `−${quantidade}` : String(quantidade);

/** Dia do calendário local, para separar o Histórico por dias. */
export const dayKey = (iso: string): string => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

/** 0 = hoje, 1 = ontem, … contado por dias do calendário, não por 24 horas. */
export const daysAgo = (iso: string, now: Date): number => {
  const d = new Date(iso);
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((b - a) / 86_400_000);
};

/** As linhas de um modelo agrupadas por fiada, pela ordem do parque (A01…D05, depois o resto). */
export function linesByFiada<T extends { fiada: string | null; cesta: string }>(lines: T[]) {
  const groups = new Map<string, T[]>();
  for (const l of lines) {
    const f = l.fiada || '?';
    if (!groups.has(f)) groups.set(f, []);
    groups.get(f)!.push(l);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => compareFiada(a, b))
    .map(([fiada, items]) => ({ fiada, items: [...items].sort((x, y) => x.cesta.localeCompare(y.cesta)) }));
}
