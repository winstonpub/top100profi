import { domToCanvas } from "modern-screenshot";

export type ImageFormat = "png" | "webp" | "jpg";

type FormatSpec = { label: string; hint: string; mime: string; quality?: number };

export const imageFormats: Record<ImageFormat, FormatSpec> = {
  png: { label: "PNG", hint: "Без потерь", mime: "image/png" },
  webp: { label: "WEBP", hint: "Лёгкий файл", mime: "image/webp", quality: 0.92 },
  jpg: { label: "JPG", hint: "Универсальный", mime: "image/jpeg", quality: 0.92 },
};

/** Картинка всегда собирается в макете этой ширины, с удвоенной плотностью пикселей. */
export const EXPORT_WIDTH = 1440;
export const EXPORT_SCALE = 2;

const BACKDROP = "#080d20";

/** Браузер не умеет кодировать выбранный формат (например, WebP в Safari). */
export class UnsupportedFormatError extends Error {}

function nextFrame() {
  return new Promise<void>((resolve) => {
    const fallback = window.setTimeout(resolve, 150);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.clearTimeout(fallback);
      resolve();
    }));
  });
}

/**
 * Снимает сцену отчёта в холст. Сцена копируется в невидимый контейнер шириной
 * EXPORT_WIDTH, поэтому результат одинаков на телефоне, ноутбуке и широком мониторе.
 */
export async function renderReport(source: HTMLElement): Promise<HTMLCanvasElement> {
  const frame = document.createElement("div");
  frame.className = "export-frame";
  frame.style.width = `${EXPORT_WIDTH}px`;
  frame.setAttribute("aria-hidden", "true");
  frame.inert = true;

  const copy = source.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  // Подсказка графика привязана к пикселям живой страницы и в копии оказалась бы не на месте.
  copy.querySelectorAll(".chart-tooltip, .chart-cursor").forEach((node) => node.remove());
  // Идентификаторы нужны только градиентам и фильтрам графика внутри <defs>.
  copy.querySelectorAll("[id]").forEach((node) => {
    if (!node.closest("defs")) node.removeAttribute("id");
  });

  frame.append(copy);
  document.body.append(frame);

  try {
    await document.fonts.ready;
    await Promise.all(Array.from(copy.querySelectorAll("img"), (image) => image.decode().catch(() => undefined)));
    await nextFrame();
    return await domToCanvas(copy, {
      width: EXPORT_WIDTH,
      height: Math.ceil(copy.getBoundingClientRect().height),
      scale: EXPORT_SCALE,
      backgroundColor: BACKDROP,
    });
  } finally {
    frame.remove();
  }
}

export function encodeCanvas(canvas: HTMLCanvasElement, format: ImageFormat): Promise<Blob> {
  const { mime, quality } = imageFormats[format];
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("Не удалось закодировать изображение"));
      else if (blob.type !== mime) reject(new UnsupportedFormatError(mime));
      else resolve(blob);
    }, mime, quality);
  });
}

export function saveBlob(blob: Blob, fileName: string, host: HTMLElement = document.body) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.hidden = true;
  host.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
