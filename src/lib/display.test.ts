import { describe, expect, it } from 'vitest';
import { daysAgo, linesByFiada, shortCesta, shortNote, signedQty } from './display';

describe('cesta curta', () => {
  it('tira o MTG1_ das cestas numeradas', () => {
    expect(shortCesta('MTG1_CB245')).toBe('CB245');
  });
  it('Palete, Caixa e cestas fora do padrão ficam iguais', () => {
    expect(shortCesta('Palete')).toBe('Palete');
    expect(shortCesta('00')).toBe('00');
    expect(shortCesta(null)).toBe('');
  });
});

describe('nota curta', () => {
  it('a nota do picking passa a "Picking · plano"', () => {
    expect(shortNote('MESCLAPRUMADA W45 (app de picking)')).toBe('Picking · MESCLAPRUMADA W45');
    expect(shortNote('BRA - 1ª PRIORIDADE PINTURA FR 22/10 (app de picking)')).toBe('Picking · BRA - 1ª PRIORIDADE PINTURA FR 22/10');
  });
  it('as notas escritas à mão ficam como estão', () => {
    expect(shortNote('Inventário 12/10/2026 — ajuste')).toBe('Inventário 12/10/2026 — ajuste');
    expect(shortNote(null)).toBe('');
  });
});

describe('quantidade com sinal', () => {
  it('entrada soma, saída tira, o resto fica sem sinal', () => {
    expect(signedQty('entrada', 49)).toBe('+49');
    expect(signedQty('saida', 99)).toBe('−99');
    expect(signedQty('transferencia', 15)).toBe('15');
    expect(signedQty('estorno', 2)).toBe('2');
  });
});

describe('dias atrás', () => {
  const now = new Date(2026, 10, 5, 9, 0);
  it('conta por dias do calendário: ontem às 23h é ontem, não hoje', () => {
    expect(daysAgo(new Date(2026, 10, 5, 0, 30).toISOString(), now)).toBe(0);
    expect(daysAgo(new Date(2026, 10, 4, 23, 0).toISOString(), now)).toBe(1);
    expect(daysAgo(new Date(2026, 10, 2, 12, 0).toISOString(), now)).toBe(3);
  });
});

describe('linhas por fiada', () => {
  const l = (cesta: string, fiada: string | null) => ({ cesta, fiada });
  it('agrupa pela ordem do parque e junta as cestas da mesma fiada', () => {
    const g = linesByFiada([l('MTG1_CB245', 'A25'), l('MTG1_CB285', 'B10'), l('MTG1_CB136', 'A23'), l('MTG1_CB304', 'A25'), l('Palete', 'RAMPA'), l('MTG1_CB100', 'B04')]);
    expect(g.map((x) => x.fiada)).toEqual(['A23', 'A25', 'B04', 'B10', 'RAMPA']);
    expect(g[1].items.map((x) => x.cesta)).toEqual(['MTG1_CB245', 'MTG1_CB304']);
  });
  it('A9 vem antes de A10 e sem fiada fica no fim', () => {
    const g = linesByFiada([l('X', 'A10'), l('Y', null), l('Z', 'A09')]);
    expect(g.map((x) => x.fiada)).toEqual(['A09', 'A10', '?']);
  });
});
