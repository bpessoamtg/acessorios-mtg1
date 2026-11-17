import { useRef, useState } from 'react';
import { ScanLine } from 'lucide-react';
import { toast } from 'sonner';
import QrScanDialog from '@/components/QrScanDialog';
import { cestaFromQr } from '@/lib/qr';
import { useAuth } from '@/contexts/AuthContext';
import { getTranslations } from '@/lib/i18n';

interface ScanCestaButtonProps {
  onCesta: (cesta: string) => void;
  className?: string;
}

// Botão da câmara ao lado dos campos de cesta: lê a etiqueta QR da cesta
const ScanCestaButton = ({ onCesta, className = '' }: ScanCestaButtonProps) => {
  const { user } = useAuth();
  const t = getTranslations(user?.username);
  const [open, setOpen] = useState(false);
  const avisado = useRef('');

  const handle = (text: string) => {
    const cesta = cestaFromQr(text);
    if (!cesta) {
      // Um QR que não é de cesta: avisa uma vez e continua a ler
      if (avisado.current !== text) {
        avisado.current = text;
        toast.error(t.qrNotCesta(text.slice(0, 40)));
      }
      return false;
    }
    avisado.current = '';
    setOpen(false);
    onCesta(cesta);
    return true;
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.scanQr}
        title={t.scanQr}
        className={`grid place-items-center rounded-md text-primary hover:bg-primary/10 active:bg-primary/20 transition-colors ${className}`}
      >
        <ScanLine className="w-5 h-5" />
      </button>
      <QrScanDialog
        open={open}
        onClose={() => setOpen(false)}
        onResult={handle}
        title={t.scanQrTitle}
        hint={t.scanQrHint}
        deniedText={t.cameraDenied}
        noCameraText={t.noCamera}
      />
    </>
  );
};

export default ScanCestaButton;
