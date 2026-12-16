// Pesquisa de modelos no Movimento: pelo modelo comercial ou pelo código SAP.

export type ModeloSap = { modelo: string; cod_sap: string | null };

/** Modelo → códigos SAP (um modelo pode ter mais do que um). */
export function sapPorModelo(linhas: ModeloSap[]): Map<string, string[]> {
  const mapa = new Map<string, string[]>();
  for (const { modelo, cod_sap } of linhas) {
    if (!modelo) continue;
    const lista = mapa.get(modelo) ?? [];
    const sap = (cod_sap ?? '').trim();
    if (sap && !lista.includes(sap)) lista.push(sap);
    mapa.set(modelo, lista);
  }
  return mapa;
}

/** O modelo serve a pesquisa se o texto aparecer no modelo ou num dos seus códigos SAP. */
export function modeloCorresponde(modelo: string, pesquisa: string, saps: string[] = []): boolean {
  const p = pesquisa.trim().toLowerCase();
  if (!p) return true;
  return modelo.toLowerCase().includes(p) || saps.some((s) => s.toLowerCase().includes(p));
}
