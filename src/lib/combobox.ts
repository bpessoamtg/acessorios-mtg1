/** Para comparar o que se escreve com as opções: "a 18" é o mesmo que "A18". */
const limpar = (s: string) => s.replace(/\s+/g, '').toUpperCase();

/**
 * O que vale um texto escrito num campo de lista sem tocar em nenhuma opção.
 * Devolve a opção se for igual (pelo valor, pelo nome curto ou por outro código
 * dela, como o SAP do modelo) ou se a pesquisa só deixar uma; senão null, para
 * o campo mostrar erro em vez de ficar calado com o valor anterior.
 */
export function resolverEscrito(
  options: string[],
  escrito: string,
  { display, matches, codes }: {
    display?: (value: string) => string;
    matches?: (option: string, search: string) => boolean;
    codes?: (option: string) => string[];
  } = {},
): string | null {
  const alvo = limpar(escrito);
  if (!alvo) return null;
  const igual = options.find((o) => limpar(o) === alvo || (display && limpar(display(o)) === alvo));
  if (igual) return igual;
  if (codes) {
    const peloCodigo = options.filter((o) => codes(o).some((c) => limpar(c) === alvo));
    if (peloCodigo.length === 1) return peloCodigo[0];
  }
  const texto = escrito.trim();
  const restam = options.filter((o) => (matches ? matches(o, texto) : limpar(o).includes(alvo)));
  return restam.length === 1 ? restam[0] : null;
}
