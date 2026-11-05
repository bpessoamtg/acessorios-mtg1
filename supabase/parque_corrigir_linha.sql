-- =====================================================
-- CORREÇÃO DE UMA LINHA DE STOCK PELO ADMIN (2026-11-05)
-- Correr uma vez no SQL Editor do Supabase (projeto mtg1-picking), depois do
-- parque_movimento.sql (usa as funções parque_bloquear e parque_pedidos de lá).
--
-- O lápis do Procurar mudava a cesta, a fiada e a quantidade de uma linha de
-- stock diretamente, sem deixar nada no Histórico. Agora a correção fica
-- registada como movimentos normais, que se podem estornar:
--   - outra cesta ou fiada: uma transferência de tudo o que a linha tinha;
--   - outra quantidade: uma entrada ou saída da diferença, já no sítio novo.
-- Mexe só na linha escolhida (pelo id): as outras paletes do mesmo modelo no
-- mesmo sítio ficam como estão.
-- =====================================================

create or replace function public.parque_corrigir_linha(
  p_pedido_id  uuid,
  p_stock_id   uuid,
  p_cesta      text,
  p_fiada      text,
  p_quantidade integer
) returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res    json;
  v_papel  text := auth.jwt() -> 'app_metadata' ->> 'role';
  v_quem   text := coalesce(nullif(auth.jwt() -> 'user_metadata' ->> 'username', ''), 'Unknown');
  v_nota   text := 'Correção do Admin (Procurar)';
  s        stock_items%rowtype;
  v_cesta  text := btrim(p_cesta);
  v_fiada  text := upper(btrim(p_fiada));
  v_mudou  boolean;
  v_delta  integer;
  v_movs   int := 0;
begin
  if v_papel is null or v_papel <> 'admin' then
    raise exception 'sem_permissao';
  end if;
  if p_pedido_id is null or p_stock_id is null then
    raise exception 'pedido_id e linha obrigatorios';
  end if;
  if coalesce(v_cesta, '') = '' or coalesce(v_fiada, '') = '' then
    raise exception 'cesta e fiada sao obrigatorias';
  end if;
  if p_quantidade is null or p_quantidade < 0 then
    raise exception 'quantidade invalida';
  end if;

  -- O mesmo pedido outra vez: devolve o resultado da primeira vez
  insert into parque_pedidos (pedido_id, resultado)
  values (p_pedido_id, '{"ok": true, "estado": "em_curso"}')
  on conflict (pedido_id) do nothing;
  if not found then
    select resultado into v_res from parque_pedidos where pedido_id = p_pedido_id;
    return v_res;
  end if;

  select * into s from stock_items where id = p_stock_id;
  if not found then
    raise exception 'linha_nao_existe';
  end if;

  -- Bloqueia o sítio antigo e o novo, sempre pela mesma ordem
  if (v_cesta || '|' || v_fiada) < (s.cesta || '|' || coalesce(s.fiada, '')) then
    perform parque_bloquear(s.modelo, v_cesta, v_fiada);
    perform parque_bloquear(s.modelo, s.cesta, s.fiada);
  else
    perform parque_bloquear(s.modelo, s.cesta, s.fiada);
    perform parque_bloquear(s.modelo, v_cesta, v_fiada);
  end if;
  -- Relê depois de bloquear: outro movimento pode ter mexido nela entretanto
  select * into s from stock_items where id = p_stock_id for update;
  if not found then
    raise exception 'linha_nao_existe';
  end if;

  v_mudou := v_cesta <> s.cesta or s.fiada is distinct from v_fiada;
  v_delta := p_quantidade - s.quantidade;
  if not v_mudou and v_delta = 0 then
    raise exception 'sem_alteracoes';
  end if;

  if v_mudou then
    update stock_items set cesta = v_cesta, fiada = v_fiada where id = s.id;
    if s.quantidade > 0 then
      insert into movements (tipo, modelo, cod_sap, cesta_origem, fiada_origem,
                             cesta_destino, fiada_destino, quantidade, utilizador, notas)
      values ('transferencia', s.modelo, s.cod_sap, s.cesta, s.fiada,
              v_cesta, v_fiada, s.quantidade, v_quem, v_nota);
      v_movs := v_movs + 1;
    end if;
  end if;

  if v_delta <> 0 then
    if p_quantidade = 0 then
      delete from stock_items where id = s.id;
    else
      update stock_items set quantidade = p_quantidade where id = s.id;
    end if;
    insert into movements (tipo, modelo, cod_sap, cesta_origem, fiada_origem,
                           cesta_destino, fiada_destino, quantidade, utilizador, notas)
    values (case when v_delta > 0 then 'entrada' else 'saida' end, s.modelo, s.cod_sap,
            v_cesta, v_fiada, v_cesta, v_fiada, abs(v_delta), v_quem, v_nota);
    v_movs := v_movs + 1;
  end if;

  v_res := json_build_object('ok', true, 'movimentos', v_movs);
  update parque_pedidos set resultado = v_res where pedido_id = p_pedido_id;
  return v_res;
end;
$$;

revoke all on function public.parque_corrigir_linha(uuid,uuid,text,text,integer) from public, anon;
grant execute on function public.parque_corrigir_linha(uuid,uuid,text,text,integer) to authenticated;
