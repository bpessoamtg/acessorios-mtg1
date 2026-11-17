import { normalizeCesta } from './inventory';

/**
 * A cesta que vem numa etiqueta QR, ou null se o código não for de uma cesta.
 * As etiquetas do parque têm só o código ("MTG1_CB001"); aceita também o código
 * dentro de um texto ou de um link, e um número sozinho ("89" → MTG1_CB089).
 */
export function cestaFromQr(text: string): string | null {
  const t = (text || '').trim();
  if (!t) return null;
  const inside = /MTG1_?CB\s*(\d{1,3})(?!\d)/i.exec(t);
  if (inside) return normalizeCesta(inside[1]);
  if (/^(?:CB)?\s*\d{1,3}$/i.test(t)) {
    const c = normalizeCesta(t);
    return /^MTG1_CB\d{3}$/.test(c) ? c : null;
  }
  const special = normalizeCesta(t);
  return ['Palete', 'Caixa', 'Lote', 'Solo'].includes(special) ? special : null;
}
