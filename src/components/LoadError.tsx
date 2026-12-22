import { Button } from '@/components/ui/button';

/** Leitura falhada: dizer que falhou, em vez de mostrar 0 ou "sem resultados". */
const LoadError = ({ message, retry, onRetry }: { message: string; retry: string; onRetry: () => void }) => (
  <div role="alert" className="p-6 grid gap-3 text-center max-w-md mx-auto">
    <p className="text-foreground font-semibold">{message}</p>
    <Button variant="outline" className="h-12" onClick={onRetry}>{retry}</Button>
  </div>
);

export default LoadError;
