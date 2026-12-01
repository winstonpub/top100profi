import { createContext, useCallback, useContext, useState } from "react";
import type { ReactNode } from "react";
import { DEFAULT_CRITICAL_THRESHOLD, DEFAULT_DATES, DEFAULT_SIGNATURES, REMOVED_SIGNATURES, defaultDepartments } from "./dashboard-data";
import type { Department, PeriodDates, RankSignatures } from "./dashboard-data";

const STORAGE_KEY = "top100profi:report";

type Stored = {
  url?: string;
  dates?: PeriodDates;
  departments?: Department[];
  criticalThreshold?: number;
  signatures?: Partial<RankSignatures>;
};

function signatureSlot(value: unknown, fallback: RankSignatures["leader"]): RankSignatures["leader"] {
  const list = Array.isArray(value) ? value : [];
  return [0, 1, 2, 3].map((index) => typeof list[index] === "string" ? list[index] : fallback[index]) as RankSignatures["leader"];
}

export function normalizeSignatures(value: Partial<RankSignatures> | undefined): RankSignatures {
  return {
    leader: signatureSlot(value?.leader, DEFAULT_SIGNATURES.leader),
    laggard: signatureSlot(value?.laggard, DEFAULT_SIGNATURES.laggard),
  };
}

function readStored(): Stored {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Stored;
    if (!parsed || typeof parsed !== "object") return {};
    // Ссылка старой интеграции больше не нужна: удаляем её из сохранённых данных.
    if ("url" in parsed) {
      delete parsed.url;
    }
    // Если сохранены старые даты по умолчанию (2025 год), обновляем на стандартные даты 2026 года:
    if (parsed.dates && (parsed.dates.before === "2025-11-03" || parsed.dates.before === "2025-10-01" || parsed.dates.before?.startsWith("2025-"))) {
      parsed.dates = DEFAULT_DATES;
    }
    // Заменяем устаревшие стандартные подписи на актуальные:
    if (parsed.signatures) {
      for (const kind of ["leader", "laggard"] as const) {
        const list = parsed.signatures[kind];
        if (Array.isArray(list)) {
          parsed.signatures[kind] = list.map((item, i) =>
            typeof item === "string" && REMOVED_SIGNATURES.has(item) ? DEFAULT_SIGNATURES[kind][i] : item,
          ) as RankSignatures["leader"];
        }
      }
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    } catch {
      // Настройки остаются доступными в памяти, даже если запись запрещена.
    }
    return parsed;
  } catch {
    return {};
  }
}

function writeStored(dates: PeriodDates, departments: Department[], criticalThreshold: number, signatures: RankSignatures) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ dates, departments, criticalThreshold, signatures }));
  } catch {
    // Приватный режим браузера: данные остаются до перезагрузки страницы.
  }
}

type ReportValue = {
  departments: Department[];
  dates: PeriodDates;
  criticalThreshold: number;
  signatures: RankSignatures;
  saveReport: (departments: Department[], dates: PeriodDates, criticalThreshold: number, signatures: RankSignatures) => void;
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
  const [signatures, setSignatures] = useState<RankSignatures>(normalizeSignatures(stored.signatures));

  const saveReport = useCallback((
    nextDepartments: Department[],
    nextDates: PeriodDates,
    nextCriticalThreshold: number,
    nextSignatures: RankSignatures,
  ) => {
    setDepartments(nextDepartments);
    setDates(nextDates);
    setCriticalThreshold(nextCriticalThreshold);
    setSignatures(nextSignatures);
    writeStored(nextDates, nextDepartments, nextCriticalThreshold, nextSignatures);
  }, []);

  return (
    <ReportContext.Provider value={{ departments, dates, criticalThreshold, signatures, saveReport }}>
      {children}
    </ReportContext.Provider>
  );
}

export function useReport() {
  const context = useContext(ReportContext);
  if (!context) throw new Error("useReport must be used inside ReportProvider");
  return context;
}
