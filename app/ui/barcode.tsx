"use client";
import { useEffect, useRef, useState } from "react";
import { ScanBarcode } from "lucide-react";
type Scanner = {
  detect: (image: ImageBitmap) => Promise<{ rawValue: string }[]>;
};
type Detector = {
  new (opts: { formats: string[] }): Scanner;
  getSupportedFormats: () => Promise<string[]>;
};
export function ScanBarcodePhoto({ found }: { found: (s: string) => void }) {
  const [formats, setFormats] = useState<string[]>([]),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    ctor = useRef<Detector | null>(null);
  useEffect(() => {
    const D = (window as unknown as { BarcodeDetector?: Detector })
      .BarcodeDetector;
    if (!D) return;
    let alive = true;
    D.getSupportedFormats()
      .then((f) => {
        if (alive) {
          ctor.current = D;
          setFormats(
            f.filter((x) =>
              ["ean_8", "ean_13", "upc_a", "upc_e", "itf"].includes(x),
            ),
          );
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!formats.length) return null;
  async function read(file: File) {
    setBusy(true);
    setStatus("");
    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = await createImageBitmap(file);
      const DetectorType = ctor.current;
      if (!DetectorType) throw new Error("Сканер недоступен");
      const detector = new DetectorType({ formats });
      const codes = await detector.detect(bitmap);
      const code = codes.find((x) => /^\d{8,14}$/.test(x.rawValue));
      if (code) found(code.rawValue);
      else setStatus("Код не распознан. Сними его крупнее или введи цифры.");
    } catch {
      setStatus("Не удалось прочитать фото. Введи цифры штрихкода.");
    } finally {
      bitmap?.close();
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <>
      <button
        className="textBtn photoBtn"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <ScanBarcode size={16} />
        {busy ? "Читаю штрихкод…" : "Штрихкод с фото"}
      </button>
      <input
        hidden
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void read(file);
        }}
      />
      {status && (
        <p className="hint" role="status">
          {status}
        </p>
      )}
    </>
  );
}
