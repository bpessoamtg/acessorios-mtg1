import { describe, it, expect } from 'vitest';
import { ultimaTroca, turnoPorConfirmar, ecraPartilhado, TURNO_KEY } from './turno';

const memoria = (inicial: Record<string, string> = {}) => {
  const m = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, v); },
    m,
  };
};
const em = (h: number, min = 0, dia = 14) => new Date(2026, 11, dia, h, min);

describe('ultimaTroca', () => {
  it('cai nas 0h, 8h e 16h', () => {
    expect(ultimaTroca(em(7, 59)).getHours()).toBe(0);
    expect(ultimaTroca(em(8, 0)).getHours()).toBe(8);
    expect(ultimaTroca(em(15, 30)).getHours()).toBe(8);
    expect(ultimaTroca(em(16, 3)).getHours()).toBe(16);
    expect(ultimaTroca(em(23, 59)).getHours()).toBe(16);
  });
});

describe('turnoPorConfirmar', () => {
  it('pergunta a quem entrou antes da troca', () => {
    const s = memoria({ [TURNO_KEY]: String(em(8, 12).getTime()) });
    expect(turnoPorConfirmar(s, em(16, 3))).toBe(true);
  });
  it('não pergunta dentro do mesmo turno', () => {
    const s = memoria({ [TURNO_KEY]: String(em(8, 12).getTime()) });
    expect(turnoPorConfirmar(s, em(15, 59))).toBe(false);
  });
  it('quem entrou ontem à tarde é perguntado de manhã', () => {
    const s = memoria({ [TURNO_KEY]: String(em(17, 0, 13).getTime()) });
    expect(turnoPorConfirmar(s, em(8, 30))).toBe(true);
  });
  it('sem hora guardada começa a contar agora', () => {
    const s = memoria();
    expect(turnoPorConfirmar(s, em(16, 3))).toBe(false);
    expect(s.m.get(TURNO_KEY)).toBe(String(em(16, 3).getTime()));
  });
});

describe('ecraPartilhado', () => {
  it('telemóvel fica de fora, tablet e PC entram', () => {
    expect(ecraPartilhado(390, 844)).toBe(false);
    expect(ecraPartilhado(844, 390)).toBe(false);
    expect(ecraPartilhado(800, 1280)).toBe(true);
    expect(ecraPartilhado(1920, 1080)).toBe(true);
  });
});
