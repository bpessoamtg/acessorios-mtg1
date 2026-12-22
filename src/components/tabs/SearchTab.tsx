import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Search, Loader2, Pencil, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { getTranslations } from '@/lib/i18n';
import LoadError from '@/components/LoadError';
import { useCestaOptions } from '@/hooks/useFieldOptions';
import { normalizeCesta } from '@/lib/inventory';
import { linesByFiada, shortCesta } from '@/lib/display';
import { corrigirLinha } from '@/lib/movimentos';
import ScanCestaButton from '@/components/ScanCestaButton';

// O servidor devolve no máximo 1000 linhas por pedido; o parque tem cerca de 325
const MAX_LINHAS = 1000;

const SearchTab = () => {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editFiada, setEditFiada] = useState('');
  const [editCesta, setEditCesta] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';
  const t = getTranslations(user?.username);
  const cestaOptions = useCestaOptions();

  const [ovMatches, setOvMatches] = useState<Record<string, string[]>>({});

  // Vírgulas, parênteses e % têm significado próprio no pedido e davam "sem resultados"
  const termo = search.replace(/[,()*%\\]/g, ' ').trim();

  const { data: results, isLoading, isError, refetch } = useQuery({
    queryKey: ['search-stock', termo],
    queryFn: async () => {
      if (termo.length < 2) return [];

      const { data: stockData, error: stockError } = await supabase
        .from('stock_items')
        .select('*')
        .or(`modelo.ilike.%${termo}%,cesta.ilike.%${termo}%,fiada.ilike.%${termo}%,cod_sap.ilike.%${termo}%`)
        .order('modelo')
        .limit(MAX_LINHAS);
      if (stockError) throw stockError;

      const { data: movData } = await supabase
        .from('movements')
        .select('modelo, cesta_destino, cesta_origem, fiada_destino, fiada_origem, notas, tipo')
        .ilike('notas', `%OV:${termo}%`)
        .limit(50);

      const ovMap: Record<string, string[]> = {};
      if (movData && movData.length > 0) {
        for (const mov of movData) {
          const ovMatch = mov.notas?.match(/OV:(\d{7})/);
          const ovLabel = ovMatch ? ovMatch[0] : '';
          const cesta = mov.cesta_destino || mov.cesta_origem || '';
          const fiada = mov.fiada_destino || mov.fiada_origem || '';
          const key = `${mov.modelo}|${cesta}|${fiada}`;
          if (!ovMap[key]) ovMap[key] = [];
          if (ovLabel && !ovMap[key].includes(ovLabel)) ovMap[key].push(ovLabel);
        }
        setOvMatches(ovMap);

        const ovModels = [...new Set(movData.map((m) => m.modelo))];
        const alreadyFound = new Set((stockData || []).map((s) => s.modelo));
        const missing = ovModels.filter((m) => !alreadyFound.has(m));
        if (missing.length > 0) {
          const { data: extraStock } = await supabase
            .from('stock_items')
            .select('*')
            .in('modelo', missing)
            .order('modelo')
            .limit(MAX_LINHAS);
          if (extraStock) return [...(stockData || []), ...extraStock];
        }
      } else {
        setOvMatches({});
      }

      return stockData || [];
    },
    enabled: termo.length >= 2,
  });

  const grouped = (results || []).reduce((acc, item) => {
    if (!acc[item.modelo]) acc[item.modelo] = [];
    acc[item.modelo].push(item);
    return acc;
  }, {} as Record<string, typeof results>);

  const handleSave = async (itemId: string, originalCesta: string) => {
    const qty = parseInt(editQty);
    if (isNaN(qty) || qty < 0) {
      toast.error(t.invalidQty);
      return;
    }
    // Only normalise a cesta the admin actually changed: an old value such as
    // "00" must not turn into MTG1_CB000 just because the quantity was edited.
    const typed = editCesta.trim();
    const cesta = typed === originalCesta ? originalCesta : normalizeCesta(typed);
    if (!cesta) {
      toast.error(t.invalidCesta);
      return;
    }
    const fiada = editFiada.trim().toUpperCase();
    if (!fiada) {
      toast.error(t.invalidCesta);
      return;
    }
    setIsSaving(true);
    try {
      // Fica no Histórico como transferência e/ou entrada ou saída, e pode ser
      // estornado de lá
      const r = await corrigirLinha(crypto.randomUUID(), itemId, cesta, fiada, qty);
      if (!r.ok) {
        console.error(r.error);
        toast.error(r.erro === 'sem_rede' ? t.correctionNoNetwork : r.erro === 'sem_permissao' ? t.sessionExpired : t.updateError);
        return;
      }
      if (r.data?.movimentos) toast.success(t.updatedSuccess);
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['search-stock'] });
      queryClient.invalidateQueries({ queryKey: ['stock-overview'] });
      queryClient.invalidateQueries({ queryKey: ['movements'] });
    } catch {
      toast.error(t.updateError);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-3 max-w-2xl mx-auto largo-pc lista-pc">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="h-12 pl-10 pr-14 text-base"
        />
        <ScanCestaButton onCesta={setSearch} className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10" />
      </div>

      <datalist id="search-cesta-options">
        {cestaOptions.map((c) => <option key={c} value={c} />)}
      </datalist>

      {isLoading && (
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      )}

      {termo.length < 2 && (
        <p className="text-center text-muted-foreground text-sm py-8 px-4">{t.searchHint}</p>
      )}

      {isError && <LoadError message={t.loadError} retry={t.retry} onRetry={() => refetch()} />}

      {termo.length >= 2 && !isLoading && !isError && Object.keys(grouped).length === 0 && (
        <p className="text-center text-muted-foreground text-sm py-8">{t.noResults}</p>
      )}

      {Object.entries(grouped).map(([modelo, items]) => {
        const totalQty = items!.reduce((sum, i) => sum + i.quantidade, 0);
        return (
          <Card key={modelo} className="p-3 item-pc">
            {/* Total grande; o SAP legível por baixo do modelo */}
            <div className="grid grid-cols-[1fr_auto] items-end gap-x-3 pb-2 border-b border-border">
              <h3 className="font-bold text-base text-foreground font-mono-app break-all">{modelo}</h3>
              <p className="row-span-2 text-right font-extrabold text-2xl leading-none tabular-nums text-foreground">
                {totalQty}
                <span className="block mt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {t.placesCount(items!.length)}
                </span>
              </p>
              <p className="text-xs font-mono-app text-foreground/70">{items?.[0]?.cod_sap ? `SAP ${items[0].cod_sap}` : ' '}</p>
            </div>
            {/* Por fiada, pela ordem do parque: é o percurso de quem vai buscar */}
            {linesByFiada(items!).map(({ fiada, items: lines }) => (
              <div key={fiada} className="grid grid-cols-[3.5rem_1fr] gap-3 py-2 border-b border-border/60 last:border-b-0 items-start">
                <span className="font-mono-app font-bold text-[15px] text-center rounded-md py-1 bg-foreground text-background">{fiada}</span>
                <ul className="grid gap-1">
                  {lines.map((item) => {
                    const ovs = ovMatches[`${item.modelo}|${item.cesta}|${item.fiada || ''}`];
                    return editingId === item.id ? (
                      <li key={item.id} className="grid grid-cols-[1fr_1fr_auto] items-center gap-1">
                        <Input
                          value={editCesta}
                          onChange={(e) => setEditCesta(e.target.value)}
                          list="search-cesta-options"
                          placeholder="Cesta"
                          aria-label="Cesta"
                          autoComplete="off"
                          className="col-span-3 h-9 text-sm font-mono-app min-w-0"
                        />
                        <Input
                          value={editFiada}
                          onChange={(e) => setEditFiada(e.target.value)}
                          placeholder="Fiada"
                          aria-label="Fiada"
                          className="h-9 text-sm font-mono-app"
                        />
                        <Input
                          type="number"
                          value={editQty}
                          onChange={(e) => setEditQty(e.target.value)}
                          aria-label={t.quantity}
                          className="h-9 text-sm font-mono-app text-right"
                          min="0"
                        />
                        <span className="flex">
                          <button
                            onClick={() => handleSave(item.id, item.cesta)}
                            disabled={isSaving}
                            aria-label="OK"
                            className="p-1.5 text-success hover:bg-success/10 rounded transition-colors"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            aria-label={t.cancel}
                            className="p-1.5 text-destructive hover:bg-destructive/10 rounded transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </span>
                      </li>
                    ) : (
                      <li key={item.id} className="flex items-center gap-2 text-sm min-h-7">
                        <span className="font-mono-app font-semibold text-foreground">{shortCesta(item.cesta)}</span>
                        {ovs && ovs.length > 0 && (
                          <span className="text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-mono-app">{ovs.join(', ')}</span>
                        )}
                        <span className="ml-auto font-bold tabular-nums text-foreground">{item.quantidade}</span>
                        {isAdmin && (
                          <button
                            onClick={() => { setEditingId(item.id); setEditQty(String(item.quantidade)); setEditFiada(item.fiada || ''); setEditCesta(item.cesta); }}
                            aria-label="Corrigir"
                            className="p-1 text-muted-foreground/70 hover:text-primary hover:bg-primary/10 rounded transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </Card>
        );
      })}
    </div>
  );
};

export default SearchTab;
