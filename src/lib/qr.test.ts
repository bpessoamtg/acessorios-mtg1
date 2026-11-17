import { describe, expect, it } from 'vitest';
import { cestaFromQr } from './qr';

describe('cesta lida do QR', () => {
  it('a etiqueta do parque traz o código da cesta', () => {
    // Conteúdo real da etiqueta MTG1_CB001
    expect(cestaFromQr('MTG1_CB001')).toBe('MTG1_CB001');
    expect(cestaFromQr(' mtg1_cb089 ')).toBe('MTG1_CB089');
  });
  it('aceita o código dentro de um link ou de um texto', () => {
    expect(cestaFromQr('https://exemplo.pt/cesta/MTG1_CB347')).toBe('MTG1_CB347');
    expect(cestaFromQr('Cesta MTG1CB12 parque')).toBe('MTG1_CB012');
  });
  it('um número sozinho é o número da cesta', () => {
    expect(cestaFromQr('89')).toBe('MTG1_CB089');
    expect(cestaFromQr('CB7')).toBe('MTG1_CB007');
  });
  it('Palete, Caixa e Lote também servem', () => {
    expect(cestaFromQr('palete')).toBe('Palete');
  });
  it('outros códigos (modelos, OV, lixo) não são cestas', () => {
    expect(cestaFromQr('CLO1B05S075')).toBeNull();
    expect(cestaFromQr('1234567')).toBeNull();
    expect(cestaFromQr('MTG1_CB1234')).toBeNull();
    expect(cestaFromQr('0')).toBeNull();
    expect(cestaFromQr('')).toBeNull();
  });
});
