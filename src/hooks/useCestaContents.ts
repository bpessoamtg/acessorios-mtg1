import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export const lerCesta = async (cesta: string) => {
  const { data, error } = await supabase
    .from('stock_items')
    .select('modelo, fiada, quantidade, cod_sap')
    .eq('cesta', cesta)
    .abortSignal(AbortSignal.timeout(10000));
  if (error) throw error;
  return data || [];
};

export const useCestaContents = (cesta: string) => {
  const { data } = useQuery({
    queryKey: ['cesta-contents', cesta],
    queryFn: () => (cesta ? lerCesta(cesta) : []),
    enabled: !!cesta,
  });
  return data || [];
};
