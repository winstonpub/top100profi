export type NeonSettings = {
  lineBeforeB: number;
  lineBeforeW: number;
  lineAfterB: number;
  lineAfterW: number;
  frameLeaderB: number;
  frameLeaderW: number;
  frameRiskB: number;
  frameRiskW: number;
};

/** Значения по умолчанию совпадают с внешним видом сайта без настроек. */
export const DEFAULT_NEON: NeonSettings = {
  lineBeforeB: 100,
  lineBeforeW: 2,
  lineAfterB: 100,
  lineAfterW: 2.6,
  frameLeaderB: 100,
  frameLeaderW: 2,
  frameRiskB: 100,
  frameRiskW: 2,
};

export type NeonControl = {
  key: keyof NeonSettings;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: "%" | "px";
};

export const neonControls: NeonControl[] = [
  { key: "lineBeforeB", label: "Прошлый срез · яркость", min: 50, max: 150, step: 5, unit: "%" },
  { key: "lineBeforeW", label: "Прошлый срез · толщина", min: 1, max: 5, step: 0.2, unit: "px" },
  { key: "lineAfterB", label: "Текущий срез · яркость", min: 50, max: 150, step: 5, unit: "%" },
  { key: "lineAfterW", label: "Текущий срез · толщина", min: 1, max: 5, step: 0.2, unit: "px" },
  { key: "frameLeaderB", label: "Лидеры · яркость", min: 50, max: 150, step: 5, unit: "%" },
  { key: "frameLeaderW", label: "Лидеры · толщина", min: 1, max: 5, step: 1, unit: "px" },
  { key: "frameRiskB", label: "Отстающие · яркость", min: 50, max: 150, step: 5, unit: "%" },
  { key: "frameRiskW", label: "Отстающие · толщина", min: 1, max: 5, step: 1, unit: "px" },
];

const STORAGE_KEY = "top100profi:neon";

function sanitize(value: unknown, fallback: number, min: number, max: number) {
  const parsed = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function loadNeon(): NeonSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Record<keyof NeonSettings, unknown>>;
    return {
      lineBeforeB: sanitize(stored.lineBeforeB, DEFAULT_NEON.lineBeforeB, 50, 150),
      lineBeforeW: sanitize(stored.lineBeforeW, DEFAULT_NEON.lineBeforeW, 1, 5),
      lineAfterB: sanitize(stored.lineAfterB, DEFAULT_NEON.lineAfterB, 50, 150),
      lineAfterW: sanitize(stored.lineAfterW, DEFAULT_NEON.lineAfterW, 1, 5),
      frameLeaderB: sanitize(stored.frameLeaderB, DEFAULT_NEON.frameLeaderB, 50, 150),
      frameLeaderW: sanitize(stored.frameLeaderW, DEFAULT_NEON.frameLeaderW, 1, 5),
      frameRiskB: sanitize(stored.frameRiskB, DEFAULT_NEON.frameRiskB, 50, 150),
      frameRiskW: sanitize(stored.frameRiskW, DEFAULT_NEON.frameRiskW, 1, 5),
    };
  } catch {
    return DEFAULT_NEON;
  }
}

export function saveNeon(settings: NeonSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Приватный режим браузера: выбор остаётся до перезагрузки страницы.
  }
}
