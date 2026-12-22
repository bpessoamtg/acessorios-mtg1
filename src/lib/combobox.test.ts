import { describe, expect, it } from 'vitest';
import { resolverEscrito } from './combobox';

const fiadas = ['A01', 'A05', 'A18', 'A19', 'B18'];

describe('resolverEscrito', () => {
  it('aceita a opção escrita por inteiro, com qualquer maiúscula ou espaço', () => {
    expect(resolverEscrito(fiadas, 'A18')).toBe('A18');
    expect(resolverEscrito(fiadas, ' a 18 ')).toBe('A18');
  });
  it('a igual ganha às que só a contêm', () => {
    expect(resolverEscrito(['A1', 'A10', 'A11'], 'A1')).toBe('A1');
  });
  it('aceita a única que resta da pesquisa', () => {
    expect(resolverEscrito(['MTG1_CB346', 'MTG1_CB347'], '347')).toBe('MTG1_CB347');
  });
  it('não escolhe quando há várias ou nenhuma', () => {
    expect(resolverEscrito(fiadas, '18')).toBeNull();
    expect(resolverEscrito(fiadas, 'Z99')).toBeNull();
    expect(resolverEscrito(fiadas, '  ')).toBeNull();
  });
  it('aceita o nome curto da cesta', () => {
    const display = (v: string) => v.replace(/^MTG1_/, '');
    expect(resolverEscrito(['MTG1_CB34', 'MTG1_CB347'], 'cb34', { display })).toBe('MTG1_CB34');
  });
  it('aceita o código SAP só se for de um modelo', () => {
    const codes = (m: string) => ({ M1: ['CI1G'], M2: ['CI2G'], M3: ['CI2G'] }[m] ?? []);
    const matches = (m: string, p: string) => m.includes(p) || codes(m).some((c) => c.includes(p));
    expect(resolverEscrito(['M1', 'M2', 'M3'], 'ci1g', { codes, matches })).toBe('M1');
    expect(resolverEscrito(['M1', 'M2', 'M3'], 'CI2G', { codes, matches })).toBeNull();
  });
});
