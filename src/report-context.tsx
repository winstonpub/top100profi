import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { DEFAULT_DATES, defaultDepartments, formatDate } from "./dashboard-data";
import type { Department, PeriodDates } from "./dashboard-data";
import { SheetError, loadSheetData } from "./google-sheets";
import type { SheetData } from "./google-sheets";

const STORAGE_KEY = "top100profi:report";

export type SheetState = {
  url: string;
  status: "idle" | "loading" | "ready" | "error";
  message: string;
};

type Stored = { url?: string; dates?: PeriodDates; departments?: Department[] };

function readStored(): Stored {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Stored;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStored(url: string, dates: PeriodDates, departments: Department[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ url, dates, departments }));
  } catch {
    // Приватный режим браузера: данные остаются до перезагрузки страницы.
  }
}

type ReportValue = {
  departments: Department[];
  dates: PeriodDates;
  sheet: SheetState;
  saveReport: (departments: Department[], dates: PeriodDates) => void;
  connectSheet: (url: string) => Promise<SheetData>;
};

const ReportContext = createContext<ReportValue | null>(null);

export function ReportProvider({ children }: { children: ReactNode }) {
  const [stored] = useState(readStored);
  const [departments, setDepartments] = useState<Department[]>(
    stored.departments?.length ? stored.departments : defaultDepartments,
  );
  const [dates, setDates] = useState<PeriodDates>(stored.dates ?? DEFAULT_DATES);
  const [sheet, setSheet] = useState<SheetState>({ url: stored.url ?? "", status: "idle", message: "" });
  const urlRef = useRef(stored.url ?? "");
  const departmentsRef = useRef(departments);

  const saveReport = useCallback((nextDepartments: Department[], nextDates: PeriodDates) => {
    departmentsRef.current = nextDepartments;
    setDepartments(nextDepartments);
    setDates(nextDates);
    writeStored(urlRef.current, nextDates, nextDepartments);
  }, []);

  /** Подключает Google Таблицу: читает её и сразу применяет данные к отчёту. */
  const connectSheet = useCallback(async (url: string): Promise<SheetData> => {
    const clean = url.trim();
    if (!clean) throw new SheetError("Вставьте ссылку на Google Таблицу.");
    setSheet({ url: clean, status: "loading", message: "" });
    try {
      const data = await loadSheetData(clean);
      const notes = new Map(departmentsRef.current.map((item) => [item.id, item.note]));
      const merged = data.departments.map((item) => ({ ...item, note: notes.get(item.id) }));
      urlRef.current = clean;
      saveReport(merged, data.dates);
      setSheet({
        url: clean,
        status: "ready",
        message: `Загружено из таблицы: ${formatDate(data.dates.before)} → ${formatDate(data.dates.after)}`,
      });
      return { dates: data.dates, departments: merged };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Не удалось загрузить таблицу.";
      setSheet({ url: clean, status: "error", message });
      throw error instanceof Error ? error : new SheetError(message);
    }
  }, [saveReport]);

  // Сохранённая таблица — источник данных при каждом открытии страницы.
  useEffect(() => {
    if (!urlRef.current) return;
    void connectSheet(urlRef.current).catch(() => {
      // Сообщение об ошибке уже показано в статусе подключения.
    });
  }, [connectSheet]);

  return (
    <ReportContext.Provider value={{ departments, dates, sheet, saveReport, connectSheet }}>
      {children}
    </ReportContext.Provider>
  );
}

export function useReport() {
  const context = useContext(ReportContext);
  if (!context) throw new Error("useReport must be used inside ReportProvider");
  return context;
}
