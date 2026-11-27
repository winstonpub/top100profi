import type { Department, PeriodDates } from "./dashboard-data";

export type SheetData = { dates: PeriodDates; departments: Department[] };

export class SheetError extends Error {}

const DEPARTMENT_COUNT = 15;
const READ_TIMEOUT = 20_000;

type GvizCell = { v?: unknown } | null;
type GvizPayload = {
  status?: string;
  errors?: { message?: string; detailed_message?: string }[];
  table?: {
    cols?: { label?: string; type?: string }[];
    rows?: { c?: GvizCell[] }[];
  };
};

/** Разбирает адрес из адресной строки Google Таблицы или её ID. */
export function parseSheetUrl(input: string): { id: string; gid: number } {
  const raw = input.trim();
  if (!raw) throw new SheetError("Вставьте ссылку на Google Таблицу.");
  const gidMatch = /[#?&]gid=(\d+)/.exec(raw);
  const gid = gidMatch ? Number(gidMatch[1]) : 0;
  const idMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]{20,})/.exec(raw);
  const id = idMatch ? idMatch[1] : (/^[a-zA-Z0-9-_]{20,}$/.test(raw) ? raw : "");
  if (!id) {
    throw new SheetError(
      "Не похоже на ссылку Google Таблицы. Скопируйте адрес из адресной строки вида docs.google.com/spreadsheets/d/…/edit — не ссылку «Опубликовать в интернете».",
    );
  }
  return { id, gid };
}

function extractPayload(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new SheetError("Не удалось прочитать таблицу. Проверьте ссылку и доступ к ней.");
  }
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new SheetError("Не удалось разобрать данные таблицы. Проверьте ссылку и доступ к ней.");
  }
}

async function readGviz(id: string, gid: number): Promise<unknown> {
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?gid=${gid}&tqx=${encodeURIComponent("out:json")}`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), READ_TIMEOUT);
  let response: Response;
  try {
    response = await fetch(url, { credentials: "omit", redirect: "follow", signal: controller.signal });
  } catch {
    throw new SheetError(
      controller.signal.aborted
        ? "Таблица не ответила за 20 секунд. Попробуйте ещё раз."
        : "Не удалось соединиться с Google Таблицей. Откройте доступ: «Файл → Доступ» — «Все, у кого есть ссылка», режим «Читатель».",
    );
  } finally {
    window.clearTimeout(timer);
  }
  const text = await response.text();
  // Закрытая таблица перенаправляет на страницу входа: данных gviz в ответе уже нет.
  if (!text.includes("google.visualization")) {
    throw new SheetError(
      response.ok
        ? "Таблица закрыта от просмотра. Откройте доступ: «Файл → Доступ» — «Все, у кого есть ссылка», режим «Читатель»."
        : `Google Таблица ответила ошибкой ${response.status}.`,
    );
  }
  return extractPayload(text);
}

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  const text = toText(value).replace(/\s/g, "").replace(/%/g, "").replace(",", ".");
  return text ? Number(text) : NaN;
}

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Понимает ГГГГ-ММ-ДД, ДД.ММ.ГГГГ, М/Д/ГГГГ и значение даты из Google Таблицы. */
function toIsoDate(value: unknown): string | null {
  const text = toText(value);
  const sheetDate = /^Date\((\d{4}),(\d{1,2}),(\d{1,2})\)$/.exec(text);
  if (sheetDate) return isoDate(Number(sheetDate[1]), Number(sheetDate[2]) + 1, Number(sheetDate[3]));
  const iso = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(text);
  if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const dotted = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
  if (dotted) return isoDate(Number(dotted[3]), Number(dotted[2]), Number(dotted[1]));
  const slashed = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (slashed) return isoDate(Number(slashed[3]), Number(slashed[1]), Number(slashed[2]));
  return null;
}

/** Собирает отчёт из ответа Google: даты из B1 и C1, отделы — из строк 2–16. */
export function buildSheetData(payload: unknown): SheetData {
  const data = payload as GvizPayload;
  const table = data?.table;
  if (!table) {
    const message = data?.errors?.[0]?.detailed_message || data?.errors?.[0]?.message;
    throw new SheetError(message || "Не удалось прочитать таблицу. Проверьте ссылку и доступ к ней.");
  }

  const cols = table.cols ?? [];
  let beforeDate = toIsoDate(cols[1]?.label);
  let afterDate = toIsoDate(cols[2]?.label);
  const found = new Map<number, Department>();

  for (const row of table.rows ?? []) {
    const cells = row.c ?? [];
    const idValue = toNumber(cells[0]?.v);

    // Даты могут лежать и в первой строке данных — тогда в A стоит подпись.
    if (!beforeDate && !afterDate && !Number.isFinite(idValue)) {
      const left = toIsoDate(cells[1]?.v);
      const right = toIsoDate(cells[2]?.v);
      if (left && right) {
        beforeDate = left;
        afterDate = right;
        continue;
      }
    }

    const id = Math.round(idValue);
    const before = toNumber(cells[1]?.v);
    const after = toNumber(cells[2]?.v);
    if (!Number.isInteger(id) || id < 1 || id > 200) continue;
    if (!Number.isFinite(before) || !Number.isFinite(after)) continue;
    found.set(id, { id, before, after });
  }

  if (!beforeDate || !afterDate) {
    throw new SheetError("Не найдены даты. Укажите их в ячейках B1 и C1 — например 2025-11-03 и 2025-12-01.");
  }

  const missing: number[] = [];
  for (let id = 1; id <= DEPARTMENT_COUNT; id += 1) {
    if (!found.has(id)) missing.push(id);
  }
  if (missing.length) {
    throw new SheetError(
      `Не хватает строк с отделами: ${missing.join(", ")}. Нужны отделы 1–15: номер в столбце A, проценты в B и C.`,
    );
  }

  const departments = Array.from({ length: DEPARTMENT_COUNT }, (_, index) => found.get(index + 1)!);
  const invalid = departments.find((item) => item.before < 0 || item.before > 100 || item.after < 0 || item.after > 100);
  if (invalid) throw new SheetError(`Отдел ${invalid.id}: проценты должны быть от 0 до 100.`);

  return { dates: { before: beforeDate, after: afterDate }, departments };
}

export async function loadSheetData(url: string): Promise<SheetData> {
  const { id, gid } = parseSheetUrl(url);
  return buildSheetData(await readGviz(id, gid));
}
