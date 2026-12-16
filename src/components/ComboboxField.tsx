import { useState, useRef, useEffect, type ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { ChevronDown } from 'lucide-react';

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
}

const ComboboxField = ({ label, value, onChange, options, placeholder, action, display, matches, hint }: ComboboxFieldProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = options.filter((opt) =>
    !search ? true : matches ? matches(opt, search) : opt.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 50);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <Label className="text-foreground">{label}</Label>
      <div className="relative">
        <Input
          ref={inputRef}
          value={isOpen ? search : display ? display(value) : value}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => {
            setIsOpen(true);
            setSearch('');
          }}
          placeholder={placeholder}
          className={action ? 'h-12 pr-12' : 'h-12 pr-8'}
          autoComplete="off"
        />
        {action ? (
          <div className="absolute right-1 top-1/2 -translate-y-1/2">{action}</div>
        ) : (
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        )}
      </div>
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-auto">
          {filtered.length === 0 ? (
            <div className="p-3 text-sm text-muted-foreground">Sem resultados</div>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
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
