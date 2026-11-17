import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';

interface QrScanDialogProps {
  open: boolean;
  onClose: () => void;
  /** Recebe o texto do QR; devolve false para continuar a ler (QR que não serve). */
  onResult: (text: string) => boolean;
  title: string;
  hint: string;
  deniedText: string;
  noCameraText: string;
}

type DetectorLike = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

// Lê QR com a câmara traseira. Usa o leitor do próprio telemóvel quando existe
// (Android/Chrome) e, senão, o jsQR, que só é descarregado quando é preciso.
const QrScanDialog = ({ open, onClose, onResult, title, hint, deniedText, noCameraText }: QrScanDialogProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(true);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: number | undefined;
    setError('');
    setStarting(true);

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(noCameraText);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (e) {
        const name = (e as DOMException)?.name;
        setError(name === 'NotAllowedError' || name === 'SecurityError' ? deniedText : noCameraText);
        return;
      }
      // O vídeo do diálogo pode ainda não estar no ecrã no primeiro instante
      for (let i = 0; i < 20 && !videoRef.current && !stopped; i++) {
        await new Promise((r) => requestAnimationFrame(r));
      }
      const video = videoRef.current;
      if (stopped || !video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      setStarting(false);

      let detector: DetectorLike | null = null;
      const BD = (window as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): DetectorLike; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
      if (BD) {
        try {
          const formats = (await BD.getSupportedFormats?.()) ?? ['qr_code'];
          if (formats.includes('qr_code')) detector = new BD({ formats: ['qr_code'] });
        } catch {
          detector = null;
        }
      }
      const jsQR = detector ? null : (await import('jsqr')).default;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      const tick = async () => {
        if (stopped) return;
        let text: string | null = null;
        if (video.readyState >= 2 && video.videoWidth) {
          if (detector) {
            const found = await detector.detect(video).catch(() => []);
            text = found[0]?.rawValue ?? null;
          } else if (jsQR && ctx) {
            // Basta meia resolução para uma etiqueta de 2-3 cm a um palmo
            const w = Math.min(640, video.videoWidth);
            const h = Math.round((video.videoHeight / video.videoWidth) * w);
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(video, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h);
            text = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' })?.data ?? null;
          }
        }
        if (text && !stopped && onResultRef.current(text)) {
          navigator.vibrate?.(80);
          return;
        }
        timer = window.setTimeout(tick, 150);
      };
      tick();
    };
    start();

    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, deniedText, noCameraText]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm p-4">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{hint}</DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="text-sm text-destructive py-6 text-center">{error}</p>
        ) : (
          <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
            {/* Moldura para apontar à etiqueta */}
            <div className="pointer-events-none absolute inset-[18%] rounded-lg border-4 border-white/80" />
            {starting && (
              <div className="absolute inset-0 grid place-items-center">
                <Loader2 className="w-8 h-8 animate-spin text-white" />
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default QrScanDialog;
