import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { CESTAS, FIADAS } from '@/lib/constants';
import { sapPorModelo } from '@/lib/modelos';

const SEM_MODELOS = { modelos: [] as string[], saps: new Map<string, string[]>() };

/** Modelos (únicos, por ordem) e os códigos SAP de cada um, para pesquisar por qualquer dos dois. */
export const useModelOptions = () => {
  const { data } = useQuery({
    queryKey: ['model-options'],
    queryFn: async () => {
      const { data } = await supabase
        .from('model_sap_lookup')
        .select('modelo, cod_sap')
        .order('modelo')
        .range(0, 4999);
      const saps = sapPorModelo(data ?? []);
      return { modelos: [...saps.keys()], saps };
    },
  });
  return data ?? SEM_MODELOS;
};

export const useCestaOptions = () => CESTAS;
export const useFiadaOptions = () => FIADAS;
