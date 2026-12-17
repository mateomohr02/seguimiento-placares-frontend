"use client";

import { useEffect, useRef, useState } from "react";
import { CameraIcon, CameraOffIcon } from "lucide-react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType, NotFoundException } from "@zxing/library";
import type { IScannerControls } from "@zxing/browser";
import { Button } from "@/components/ui/button";

// Lector de cámara reutilizable: devuelve el texto crudo de lo que lee (el QR de la etiqueta de despacho trae sus campos
// separados por TAB y se manda tal cual al backend). Misma técnica que el escáner de piezas (BarcodeDetector nativo y, si no
// existe, zxing), pero con formatos a elección. No cambia el escaneo de piezas de /escaneo (escaner-camara.tsx).
export type FormatoCamara = "qr_code" | "code_39";
const ZXING: Record<FormatoCamara, BarcodeFormat> = { qr_code: BarcodeFormat.QR_CODE, code_39: BarcodeFormat.CODE_39 };

interface BarcodeDetectorCtor {
  new (opts: { formats: string[] }): { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> };
}

/** Cooldown: el mismo texto no se entrega dos veces seguidas dentro de `cooldownMs` (la etiqueta sigue en cuadro). */
export function LectorCamara({ formatos, onDecoded, cooldownMs = 4000 }: { formatos: FormatoCamara[]; onDecoded: (texto: string) => void | Promise<void>; cooldownMs?: number }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activa, setActiva] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const alLeer = useRef(onDecoded);
  const ultimo = useRef({ texto: "", hasta: 0 });
  const ocupado = useRef(false);
  useEffect(() => {
    alLeer.current = onDecoded;
  });
  const clave = formatos.join(",");

  useEffect(() => {
    if (!activa) return;
    let cancelado = false;
    let stream: MediaStream | undefined;
    let controles: IScannerControls | undefined;
    let bucle: ReturnType<typeof setTimeout> | undefined;
    const video = videoRef.current;

    async function entregar(texto: string) {
      const ahora = Date.now();
      if (ocupado.current || (texto === ultimo.current.texto && ahora < ultimo.current.hasta)) return;
      ocupado.current = true;
      ultimo.current = { texto, hasta: ahora + cooldownMs };
      navigator.vibrate?.(60);
      try {
        await alLeer.current(texto);
      } finally {
        ocupado.current = false;
        ultimo.current = { texto, hasta: Date.now() + cooldownMs };
      }
    }

    async function iniciar() {
      if (!window.isSecureContext) return setAviso("La cámara necesita HTTPS: entrá por la dirección segura de la tablet, no por HTTP.");
      if (!navigator.mediaDevices?.getUserMedia) return setAviso("Este navegador no permite usar la cámara.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (cancelado || !video) return;
        video.srcObject = stream;
        await video.play().catch(() => {});
        const BD = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
        const lista = clave.split(",") as FormatoCamara[];
        if (BD) {
          const detector = new BD({ formats: lista });
          const tick = async () => {
            if (cancelado) return;
            try {
              if (video.readyState >= 2) {
                const codigos = await detector.detect(video);
                if (codigos[0]) void entregar(codigos[0].rawValue);
              }
            } catch {
              // cuadro sin código
            }
            if (!cancelado) bucle = setTimeout(tick, 150);
          };
          void tick();
        } else {
          const hints = new Map<DecodeHintType, unknown>([[DecodeHintType.POSSIBLE_FORMATS, lista.map((f) => ZXING[f])]]);
          controles = await new BrowserMultiFormatReader(hints).decodeFromStream(stream, video, (res, err) => {
            if (res) void entregar(res.getText());
            else if (err && !(err instanceof NotFoundException)) {
              // NotFoundException = «no hay código en este cuadro»
            }
          });
        }
      } catch (e) {
        if (!cancelado) setAviso(e instanceof Error ? e.message : "No se pudo acceder a la cámara.");
      }
    }

    // Strict Mode (dev) monta y desmonta en el mismo tick: se difiere el pedido para no abrir dos cámaras.
    const t = setTimeout(() => void iniciar(), 100);
    return () => {
      cancelado = true;
      clearTimeout(t);
      if (bucle) clearTimeout(bucle);
      try {
        controles?.stop();
      } catch {}
      stream?.getTracks().forEach((p) => p.stop());
      if (video) video.srcObject = null;
    };
  }, [activa, clave, cooldownMs]);

  return (
    <div className="flex flex-col gap-2">
      {/* Ancho limitado para que la altura no pase de media pantalla (tablet apaisada); centrada si sobra lugar. */}
      <div className="relative mx-auto aspect-4/3 w-full max-w-[calc(50dvh*4/3)] overflow-hidden rounded-xl bg-black">
        {activa && !aviso ? (
          <>
            <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
            {/* Mira cuadrada para el QR: solo guía; se lee todo el cuadro. */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="size-[60%] rounded-2xl border-4 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />
            </div>
          </>
        ) : (
          <p className="flex h-full items-center justify-center p-6 text-center text-sm text-gray-200">{aviso ?? "La cámara está apagada."}</p>
        )}
      </div>
      <Button type="button" variant="outline" className="h-11 text-base" onClick={() => {
          setAviso(null);
          setActiva((a) => !a);
        }}>
        {activa ? <CameraOffIcon aria-hidden /> : <CameraIcon aria-hidden />} {activa ? "Apagar la cámara" : "Prender la cámara"}
      </Button>
    </div>
  );
}
