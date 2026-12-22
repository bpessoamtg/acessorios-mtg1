import { useState, useRef, useEffect, type ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { ChevronDown } from 'lucide-react';
import { resolverEscrito } from '@/lib/combobox';

interface ComboboxFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  /** Botão dentro do campo, à direita (a câmara do QR nos campos de cesta). */
  action?: ReactNode;
  /** Como mostrar o valor escolhido (as cestas aparecem curtas: CB001). */
  display?: (value: string) => string;
  /** Pesquisa própria (o modelo também se encontra pelo código SAP). */
  matches?: (option: string, search: string) => boolean;
  /** Texto pequeno à direita de cada opção (o código SAP do modelo). */
  hint?: (option: string) => string;
  /** Outros códigos da opção que valem por ela quando escritos por inteiro. */
  codes?: (option: string) => string[];
  /** Mensagem quando o que se escreveu não é nenhuma opção. */
  notInList?: (typed: string) => string;
}

const ComboboxField = ({ label, value, onChange, options, placeholder, action, display, matches, hint, codes, notInList }: ComboboxFieldProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  // O que se escreveu e não está na lista: fica à vista, com aviso
  const [recusado, setRecusado] = useState('');

  const filtered = options.filter((opt) =>
    !search ? true : matches ? matches(opt, search) : opt.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 50);

  useEffect(() => { if (value) setRecusado(''); }, [value]);

  // Sair do campo sem tocar na lista: vale o que se escreveu. Antes voltava em
  // silêncio ao valor anterior, e o movimento ia para a fiada errada.
  const fechar = () => {
    if (!isOpen) return;
    const typed = search.trim();
    setIsOpen(false);
    setSearch('');
    if (!typed) return;
    const opt = resolverEscrito(options, typed, { display, matches, codes });
    if (opt) {
      setRecusado('');
      if (opt !== value) onChange(opt);
    } else {
      setRecusado(typed);
      if (value) onChange('');
    }
  };

  return (
    <div className="relative">
      <Label className="text-foreground">{label}</Label>
      <div className="relative">
        <Input
          value={isOpen ? search : recusado || (display ? display(value) : value)}
          aria-invalid={!!recusado}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => {
            setIsOpen(true);
            setSearch('');
          }}
          onBlur={fechar}
          onKeyDown={(e) => {
            // Enter fecha o campo com o que está escrito, sem enviar o formulário
            if (e.key === 'Enter' && isOpen) { e.preventDefault(); fechar(); }
          }}
          placeholder={placeholder}
          className={`${action ? 'h-12 pr-12' : 'h-12 pr-8'} ${recusado && !isOpen ? 'border-destructive text-destructive' : ''}`}
          autoComplete="off"
        />
        {action ? (
          <div className="absolute right-1 top-1/2 -translate-y-1/2">{action}</div>
        ) : (
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        )}
      </div>
      {recusado && !isOpen && (
        <p role="alert" className="mt-1 text-xs font-semibold text-destructive">{notInList ? notInList(recusado) : recusado}</p>
      )}
      {isOpen && (
        // Tocar na lista (ou arrastá-la) não tira o foco ao campo antes do toque contar
        <div onMouseDown={(e) => e.preventDefault()} className="absolute z-50 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-auto">
          {filtered.length === 0 ? (
            <div className="p-3 text-sm text-muted-foreground">Sem resultados</div>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setRecusado('');
                  onChange(opt);
                  setIsOpen(false);
                  setSearch('');
                }}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-baseline justify-between gap-3 ${
                  opt === value ? 'bg-primary/10 text-primary font-medium' : 'text-foreground'
                }`}
              >
                <span>{opt}</span>
                {hint?.(opt) && (
                  <span className="text-xs font-mono-app text-muted-foreground truncate">{hint(opt)}</span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default ComboboxField;
