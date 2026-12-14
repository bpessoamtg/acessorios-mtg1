// Mudança de turno nos tablets partilhados (2026-12-14).
//
// Turnos 8-16, 16-24 e 0-8. A app de picking guarda no aparelho a hora em que a
// pessoa se identificou (mesmo domínio, mesmo localStorage). Se essa hora é de
// antes da última troca, o primeiro toque aqui manda para o picking, que pergunta
// quem está a usar (quem fica em horas extra só põe o PIN) e volta para aqui.
// Nunca nos telemóveis, nem para admins ou consulta.

export const TURNO_KEY = 'sessao_turno_desde';
export const TURNO_HORAS = [0, 8, 16];

type Armazem = Pick<Storage, 'getItem' | 'setItem'>;

/** Início do turno em que `agora` está. */
export function ultimaTroca(agora: Date = new Date()): Date {
  const h = Math.max(...TURNO_HORAS.filter((x) => x <= agora.getHours()));
  const d = new Date(agora);
  d.setHours(h, 0, 0, 0);
  return d;
}

/** Ecrã de tablet ou PC (o mesmo corte do layout): telemóveis ficam de fora. */
export const ecraPartilhado = (w: number, h: number) => w >= 700 && h >= 600;

export function marcarTurno(storage: Armazem, agora = Date.now()): void {
  try {
    storage.setItem(TURNO_KEY, String(agora));
  } catch {
    /* sem storage: não há troca de turno a controlar */
  }
}

/**
 * true se a pessoa se identificou antes da última troca de turno. Sem hora
 * guardada (sessão antiga) começa a contar agora e não pergunta.
 */
export function turnoPorConfirmar(storage: Armazem, agora: Date = new Date()): boolean {
  let desde = 0;
  try {
    desde = Number(storage.getItem(TURNO_KEY)) || 0;
  } catch {
    return false;
  }
  if (!desde) {
    marcarTurno(storage, agora.getTime());
    return false;
  }
  return desde < ultimaTroca(agora).getTime();
}
