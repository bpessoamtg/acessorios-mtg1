import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import MovementTab from '@/components/tabs/MovementTab';
import HistoryTab from '@/components/tabs/HistoryTab';
import SearchTab from '@/components/tabs/SearchTab';
import StockTab from '@/components/tabs/StockTab';
import MessagesTab from '@/components/tabs/MessagesTab';
import InventoryTab from '@/components/tabs/InventoryTab';
import { Package, History, Search, BarChart3, LogOut, Mail, ClipboardCheck, Truck } from 'lucide-react';
import { PICKING_URL, isConsulta } from '@/lib/constants';
import { getTranslations } from '@/lib/i18n';
import { ecraPartilhado, turnoPorConfirmar } from '@/lib/turno';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isInventory = user?.role === 'inventory';
  // Gestores de produto: só veem onde está o material e o que se fez
  const soVer = isConsulta(user?.username);
  const [activeTab, setActiveTab] = useState<string>(isInventory ? 'inventory' : soVer ? 'search' : 'movement');
  const t = getTranslations(user?.username);

  // Mudança de turno: num tablet partilhado, o primeiro toque depois das 8h, 16h
  // ou 0h vai ao picking perguntar quem está a usar (lá, quem fica em horas extra
  // só põe o PIN) e volta. Nunca com uma janela aberta nem para admins/consulta.
  useEffect(() => {
    if (!user || isAdmin || soVer) return;
    const aoTocar = (ev: PointerEvent) => {
      if (!ecraPartilhado(window.innerWidth, window.innerHeight)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if (!turnoPorConfirmar(localStorage)) return;
      ev.preventDefault();
      ev.stopPropagation();
      window.location.href = PICKING_URL + '#turno=parque';
    };
    document.addEventListener('pointerdown', aoTocar, true);
    return () => document.removeEventListener('pointerdown', aoTocar, true);
  }, [user, isAdmin, soVer]);

  const { data: unreadCount } = useQuery({
    queryKey: ['admin-unread-count'],
    queryFn: async () => {
      const { count } = await supabase
        .from('admin_notifications')
        .select('*', { count: 'exact', head: true })
        .eq('lida', false);
      return count || 0;
    },
    enabled: isAdmin,
    refetchInterval: 30000,
  });

  const tabs = isInventory
    ? [{ id: 'inventory', label: 'Inventário', icon: ClipboardCheck }]
    : soVer
    ? [
        { id: 'search', label: t.search, icon: Search },
        { id: 'stock', label: t.stock, icon: BarChart3 },
        { id: 'history', label: t.history, icon: History },
      ]
    : [
        { id: 'movement', label: t.movement, icon: Package },
        { id: 'search', label: t.search, icon: Search },
        { id: 'stock', label: t.stock, icon: BarChart3 },
        { id: 'history', label: t.history, icon: History },
        // As Mensagens do Admin estão no cabeçalho: seis separadores não cabiam
        ...(isAdmin ? [{ id: 'inventory', label: 'Inventário', icon: ClipboardCheck }] : []),
      ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="bg-card border-b border-border px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" width={32} height={32} className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-base font-bold text-foreground leading-tight truncate">{t.appTitle}</h1>
            {/* Quem está com o telemóvel: a inicial num círculo e o nome */}
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
              <span className="w-4 h-4 rounded-full bg-primary text-primary-foreground text-[9px] font-bold grid place-items-center">
                {(user?.username || '?').charAt(0).toUpperCase()}
              </span>
              <span className="font-medium text-foreground/80 truncate">{user?.username}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isAdmin && (
            <button
              onClick={() => setActiveTab('messages')}
              aria-label={(unreadCount ?? 0) > 0 ? `${t.messages} (${unreadCount})` : t.messages}
              aria-pressed={activeTab === 'messages'}
              className={`relative p-2 rounded-full transition-colors ${
                activeTab === 'messages' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-primary'
              }`}
            >
              <Mail className="w-5 h-5" />
              {(unreadCount ?? 0) > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground text-[9px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          )}
          {/* O perfil de inventário só conta stock: não faz picking */}
          {!isInventory && (
            <a
              href={PICKING_URL}
              title={t.goToPickingHint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors"
            >
              <Truck className="w-4 h-4" />
              {t.goToPicking}
            </a>
          )}
          <button onClick={logout} aria-label="Sair" className="p-2 text-muted-foreground hover:text-destructive transition-colors">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* The window scrolls, not <main>: an overflow here would trap sticky headers. */}
      <main className="flex-1 pb-24">
        {activeTab === 'movement' && !isInventory && !soVer && <MovementTab />}
        {activeTab === 'search' && !isInventory && <SearchTab />}
        {activeTab === 'stock' && !isInventory && <StockTab />}
        {activeTab === 'history' && !isInventory && <HistoryTab />}
        {activeTab === 'messages' && isAdmin && <MessagesTab />}
        {activeTab === 'inventory' && (isInventory || isAdmin) && <InventoryTab />}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border flex z-50 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 flex flex-col items-center gap-0.5 px-1 transition-colors ${
                isActive ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              {/* O separador ativo leva um fundo: lê-se melhor ao sol e com luvas */}
              <span className={`px-4 py-1 rounded-full transition-colors ${isActive ? 'bg-primary/10' : ''}`}>
                <Icon className="w-5 h-5" />
              </span>
              <span className={`text-[11.5px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default Dashboard;
