import { Fragment, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { pt as ptLocale } from 'date-fns/locale';
import { enUS } from 'date-fns/locale';
import { Loader2, Download, Undo2, Search, ArrowRight, MoreHorizontal } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { dayKey, daysAgo, shortCesta, shortNote, signedQty } from '@/lib/display';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { getTranslations } from '@/lib/i18n';
import LoadError from '@/components/LoadError';
import { estornarMovimento } from '@/lib/movimentos';
import { isConsulta } from '@/lib/constants';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const HistoryTab = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [estornoTarget, setEstornoTarget] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [filter, setFilter] = useState('');
  const isAdmin = user?.role === 'admin';
  const t = getTranslations(user?.username);
  const isDeepak = user?.username === 'Deepak';
  const dateLocale = isDeepak ? enUS : ptLocale;

  // A pesquisa corre na base de dados: filtrar só as últimas 100 linhas escondia
  // os movimentos mais antigos de uma cesta ou de um modelo.
  const search = filter.trim().replace(/[,()*%\\]/g, ' ').trim();

  const { data: movements, isLoading, isError, refetch } = useQuery({
    queryKey: ['movements', search],
    queryFn: async () => {
      let query = supabase.from('movements').select('*').order('created_at', { ascending: false });
      if (search) {
        query = query
          .or(`modelo.ilike.%${search}%,cesta_origem.ilike.%${search}%,cesta_destino.ilike.%${search}%`)
          .limit(300);
      } else {
        query = query.limit(100);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    placeholderData: (previous) => previous,
  });

  // Movimentos que já têm estorno (ligação gravada a partir de 2026-10-20)
  const estornados = new Set((movements || []).map((m: any) => m.estorno_de).filter(Boolean));

  const filteredMovements = movements;

  // Cor e nome de cada tipo: só na barra à esquerda e no número
  const getTypeInfo = (tipo: string) => {
    switch (tipo) {
      case 'entrada': return { label: t.entry, stripe: 'border-l-success', color: 'text-success' };
      case 'saida': return { label: t.exit, stripe: 'border-l-destructive', color: 'text-destructive' };
      case 'transferencia': return { label: t.transfer, stripe: 'border-l-primary', color: 'text-primary' };
      case 'estorno': return { label: t.reversal, stripe: 'border-l-warning', color: 'text-warning-foreground' };
      default: return { label: tipo, stripe: 'border-l-border', color: 'text-foreground' };
    }
  };

  const now = new Date();
  const dayLabel = (iso: string) => {
    const ago = daysAgo(iso, now);
    const day = format(new Date(iso), isDeepak ? 'EEEE, d MMM' : "EEEE, d 'de' MMM", { locale: dateLocale });
    return ago === 0 ? `${t.today} · ${day}` : ago === 1 ? `${t.yesterday} · ${day}` : day;
  };

  // Fiada primeiro, cesta curta: "A14 CB132"
  const Loc = ({ cesta, fiada }: { cesta: string | null; fiada: string | null }) => (
    <span className="inline-flex items-baseline gap-1">
      <span className="font-mono-app font-bold bg-muted rounded px-1.5">{fiada || '?'}</span>
      <span className="font-mono-app">{shortCesta(cesta)}</span>
    </span>
  );

  // Um número por estorno: um duplo toque ou um reenvio não estorna duas vezes
  const pedidoEstorno = useRef<{ movimento: string; id: string } | null>(null);

  const handleEstorno = async () => {
    if (!estornoTarget || isProcessing) return;
    setIsProcessing(true);
    const m = estornoTarget;
    if (!pedidoEstorno.current || pedidoEstorno.current.movimento !== m.id) {
      pedidoEstorno.current = { movimento: m.id, id: crypto.randomUUID() };
    }

    try {
      // Uma só gravação na base de dados: repõe o stock e regista o estorno, ou
      // não faz nada (e diz porquê)
      const r = await estornarMovimento(pedidoEstorno.current.id, m.id);
      if (!r.ok) {
        console.error(r.error);
        toast.error(
          r.erro === 'ja_estornado' ? t.reversalAlreadyDone
            : r.erro === 'stock_insuficiente' ? t.reversalInsufficient
            : r.erro === 'sem_rede' ? t.reversalNoNetwork
            : r.erro === 'sem_permissao' ? t.sessionExpired
            : t.reversalError,
          { duration: 6000 }
        );
        if (r.erro !== 'sem_rede') {
          pedidoEstorno.current = null;
          setEstornoTarget(null);
        }
        return;
      }
      pedidoEstorno.current = null;
      setEstornoTarget(null);
      queryClient.invalidateQueries({ queryKey: ['movements'] });
      queryClient.invalidateQueries({ queryKey: ['stock-overview'] });
      toast.success(t.reversalSuccess);
    } catch (error) {
      console.error(error);
      toast.error(t.reversalError);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExport = () => {
    if (!movements?.length) return;
    const exportData = movements.map((m) => ({
      Data: format(new Date(m.created_at), 'dd/MM/yyyy HH:mm', { locale: dateLocale }),
      Tipo: m.tipo,
      Modelo: m.modelo,
      'Cod SAP': m.cod_sap || '',
      Quantidade: m.quantidade,
      'Cesta Origem': m.cesta_origem || '',
      'Fiada Origem': m.fiada_origem || '',
      'Cesta Destino': m.cesta_destino || '',
      'Fiada Destino': m.fiada_destino || '',
      Utilizador: m.utilizador,
      Notas: m.notas || '',
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'History');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf], { type: 'application/octet-stream' }), `history_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(t.exportDone);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-2 max-w-2xl mx-auto largo-pc lista-pc">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">{t.movementHistory}</h2>
        {isAdmin && (
          <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5">
            <Download className="w-4 h-4" /> {t.exportBtn}
          </Button>
        )}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={isDeepak ? 'Model or basket' : 'Modelo ou cesta'}
          className="h-10 pl-10"
        />
      </div>

      {isError && <LoadError message={t.loadError} retry={t.retry} onRetry={() => refetch()} />}

      {!isError && !filteredMovements?.length && (
        <p className="text-muted-foreground text-sm text-center py-8">{t.noMovements}</p>
      )}

      {filteredMovements?.map((m, i) => {
        const info = getTypeInfo(m.tipo);
        const reversed = estornados.has(m.id);
        const canEstorno = m.tipo !== 'estorno' && !reversed && !isConsulta(user?.username);
        const newDay = i === 0 || dayKey(filteredMovements[i - 1].created_at) !== dayKey(m.created_at);
        const moved = m.cesta_destino && (m.cesta_destino !== m.cesta_origem || m.fiada_destino !== m.fiada_origem);
        const note = shortNote(m.notas);
        return (
          <Fragment key={m.id}>
            {newDay && (
              <p className="pt-2 px-0.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground first-letter:uppercase">
                {dayLabel(m.created_at)}
              </p>
            )}
            <Card className={`item-pc py-2.5 pl-3 pr-2 border-l-4 ${info.stripe} grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 ${reversed ? 'opacity-60' : ''}`}>
              <p className="font-mono-app font-bold text-sm text-foreground break-all">{m.modelo}</p>
              <p className={`row-span-2 text-right font-extrabold text-2xl leading-none tabular-nums ${info.color} ${reversed ? 'line-through' : ''}`}>
                {signedQty(m.tipo, m.quantidade)}
                <span className="block mt-1 text-[10px] font-semibold tracking-wide uppercase text-muted-foreground no-underline">{info.label}</span>
              </p>
              <p className="text-sm text-foreground flex flex-wrap items-center gap-1.5">
                <Loc cesta={m.cesta_origem} fiada={m.fiada_origem} />
                {moved && (
                  <>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" aria-label={t.to} />
                    <Loc cesta={m.cesta_destino} fiada={m.fiada_destino} />
                  </>
                )}
              </p>
              {note && <p className="col-span-2 text-xs text-muted-foreground break-words">{note}</p>}
              <div className="col-span-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {format(new Date(m.created_at), 'HH:mm')} · {m.utilizador}
                  {reversed && <span className="ml-1.5 font-semibold text-warning-foreground">· {t.reversed}</span>}
                </span>
                {canEstorno && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-7 w-8 p-0 text-muted-foreground" aria-label={t.moreOptions}>
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="text-destructive focus:text-destructive gap-2" onSelect={() => setEstornoTarget(m)}>
                        <Undo2 className="w-4 h-4" /> {t.reverseThis}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </Card>
          </Fragment>
        );
      })}

      <AlertDialog open={!!estornoTarget} onOpenChange={(open) => !open && setEstornoTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.confirmReversal}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.reversalQuestion}{' '}
              <strong>{estornoTarget?.tipo}</strong> {t.of}{' '}
              <strong>{estornoTarget?.quantidade} un.</strong> {t.of}{' '}
              <strong>{estornoTarget?.modelo}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isProcessing}>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); handleEstorno(); }} disabled={isProcessing} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {isProcessing ? t.processing : t.confirmReversal}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default HistoryTab;
