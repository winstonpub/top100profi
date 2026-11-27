import { createContext, useCallback, useContext, useState } from "react";
import type { ReactNode } from "react";
import { DEFAULT_CRITICAL_THRESHOLD, DEFAULT_DATES, defaultDepartments } from "./dashboard-data";
import type { Department, PeriodDates } from "./dashboard-data";

const STORAGE_KEY = "top100profi:report";

type Stored = { url?: string; dates?: PeriodDates; departments?: Department[]; criticalThreshold?: number };

function readStored(): Stored {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Stored;
    if (!parsed || typeof parsed !== "object") return {};
    // Ссылка старой интеграции больше не нужна: удаляем её из сохранённых данных.
    if ("url" in parsed) {
      delete parsed.url;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      } catch {
        // Настройки остаются доступными в памяти, даже если запись запрещена.
      }
    }
    return parsed;
  } catch {
    return {};
  }
}

function writeStored(dates: PeriodDates, departments: Department[], criticalThreshold: number) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ dates, departments, criticalThreshold }));
  } catch {
    // Приватный режим браузера: данные остаются до перезагрузки страницы.
  }
}

type ReportValue = {
  departments: Department[];
  dates: PeriodDates;
  criticalThreshold: number;
  saveReport: (departments: Department[], dates: PeriodDates, criticalThreshold: number) => void;
};

const ReportContext = createContext<ReportValue | null>(null);

export function ReportProvider({ children }: { children: ReactNode }) {
  const [stored] = useState(readStored);
  const [departments, setDepartments] = useState<Department[]>(
    stored.departments?.length ? stored.departments : defaultDepartments,
  );
  const [dates, setDates] = useState<PeriodDates>(stored.dates ?? DEFAULT_DATES);
  const [criticalThreshold, setCriticalThreshold] = useState(
    typeof stored.criticalThreshold === "number" && Number.isFinite(stored.criticalThreshold)
      && stored.criticalThreshold >= 0 && stored.criticalThreshold <= 100
      ? stored.criticalThreshold : DEFAULT_CRITICAL_THRESHOLD,
  );

  const saveReport = useCallback((nextDepartments: Department[], nextDates: PeriodDates, nextCriticalThreshold: number) => {
    setDepartments(nextDepartments);
    setDates(nextDates);
    setCriticalThreshold(nextCriticalThreshold);
    writeStored(nextDates, nextDepartments, nextCriticalThreshold);
  }, []);

  return (
    <ReportContext.Provider value={{ departments, dates, criticalThreshold, saveReport }}>
      {children}
    </ReportContext.Provider>
  );
}

export function useReport() {
  const context = useContext(ReportContext);
  if (!context) throw new Error("useReport must be used inside ReportProvider");
  return context;
}
