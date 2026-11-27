export type Department = {
  id: number;
  before: number;
  after: number;
  note?: string;
};

export type Series = "before" | "after";

export type PeriodDates = {
  before: string;
  after: string;
};

export const DEFAULT_DATES: PeriodDates = { before: "2025-11-03", after: "2025-12-01" };
export const DEFAULT_CRITICAL_THRESHOLD = 3;

export const defaultDepartments: Department[] = [
  { id: 1, before: 98, after: 94.8 },
  { id: 2, before: 95.3, after: 96.4 },
  { id: 3, before: 93.9, after: 98 },
  { id: 4, before: 98.4, after: 99.8, note: "Абсолютный чемпион!" },
  { id: 5, before: 91.1, after: 92.3, note: "Низкий показатель" },
  { id: 6, before: 97.4, after: 84.9, note: "Самое сильное падение" },
  { id: 7, before: 95.6, after: 98.1 },
  { id: 8, before: 97, after: 97.3 },
  { id: 9, before: 95.1, after: 95.7 },
  { id: 10, before: 95.9, after: 99.2, note: "Отличный рост!" },
  { id: 11, before: 96.5, after: 97.1 },
  { id: 12, before: 96.4, after: 97.4 },
  { id: 13, before: 97.6, after: 97.8 },
  { id: 14, before: 95, after: 92.5 },
  { id: 15, before: 96.8, after: 97.2 },
];

export const percent = (number: number, digits = 2) => `${number.toFixed(digits)}%`;
export const difference = ({ before, after }: Department) => Number((after - before).toFixed(2));

export type ChartSignal = "up" | "down" | "crown" | null;

export function getChartSignal(department: Department, criticalThreshold: number): ChartSignal {
  if (department.before === 100 && department.after === 100) return "crown";

  const change = difference(department);
  if (change > 0 && change >= criticalThreshold) return "up";
  if (change < 0 && -change >= criticalThreshold) return "down";
  return null;
}

export const average = (list: Department[], series: Series) =>
  list.reduce((sum, department) => sum + department[series], 0) / list.length;

export const getLeaders = (list: Department[]) =>
  [...list].sort((a, b) => b.after - a.after || a.id - b.id).slice(0, 4);

export const getLaggards = (list: Department[]) =>
  [...list].sort((a, b) => a.after - b.after || a.id - b.id).slice(0, 4);

export function signedChange(number: number, digits = 2) {
  const value = Number(number.toFixed(digits));
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)} п.п.`;
}

export function formatDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : iso;
}

export function formatDateCompact(iso: string) {
  return formatDate(iso).slice(0, 5);
}
