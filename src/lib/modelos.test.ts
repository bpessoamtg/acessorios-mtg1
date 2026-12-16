import { describe, it, expect } from 'vitest';
import { sapPorModelo, modeloCorresponde } from './modelos';

describe('pesquisa de modelos por modelo ou SAP', () => {
  const mapa = sapPorModelo([
    { modelo: 'CIBR0000G', cod_sap: '400012345' },
    { modelo: 'CIBR0000G', cod_sap: '400012399' },
    { modelo: 'CITR0000G', cod_sap: null },
    { modelo: 'CITR0000G', cod_sap: '400012345' },
  ]);

  it('junta os códigos SAP de cada modelo, sem repetir', () => {
    expect(mapa.get('CIBR0000G')).toEqual(['400012345', '400012399']);
    expect(mapa.get('CITR0000G')).toEqual(['400012345']);
  });

  it('encontra pelo modelo comercial, sem distinguir maiúsculas', () => {
    expect(modeloCorresponde('CIBR0000G', 'cibr', mapa.get('CIBR0000G'))).toBe(true);
  });

  it('encontra pelo código SAP, inteiro ou em parte', () => {
    expect(modeloCorresponde('CIBR0000G', '400012399', mapa.get('CIBR0000G'))).toBe(true);
    expect(modeloCorresponde('CIBR0000G', '12399', mapa.get('CIBR0000G'))).toBe(true);
    expect(modeloCorresponde('CITR0000G', '12399', mapa.get('CITR0000G'))).toBe(false);
  });

  it('sem texto mostra todos', () => {
    expect(modeloCorresponde('X', '  ')).toBe(true);
  });
});
