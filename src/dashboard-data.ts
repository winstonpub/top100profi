export type Department = {
  id: number;
  before: number;
  after: number;
};

export type RankKind = "leader" | "laggard";

export type RankSignatures = {
  leader: [string, string, string, string];
  laggard: [string, string, string, string];
};

export type RankPlace = {
  kind: RankKind;
  place: number;
};

export type Series = "before" | "after";

export type PeriodDates = {
  before: string;
  after: string;
};

export const DEFAULT_DATES: PeriodDates = { before: "2026-11-01", after: "2026-11-30" };
export const DEFAULT_CRITICAL_THRESHOLD = 3;

export const defaultDepartments: Department[] = [
  { id: 1, before: 98, after: 94.8 },
  { id: 2, before: 95.3, after: 96.4 },
  { id: 3, before: 93.9, after: 98 },
  { id: 4, before: 98.4, after: 99.8 },
  { id: 5, before: 91.1, after: 92.3 },
  { id: 6, before: 97.4, after: 84.9 },
  { id: 7, before: 95.6, after: 98.1 },
  { id: 8, before: 97, after: 97.3 },
  { id: 9, before: 95.1, after: 95.7 },
  { id: 10, before: 95.9, after: 99.2 },
  { id: 11, before: 96.5, after: 97.1 },
  { id: 12, before: 96.4, after: 97.4 },
  { id: 13, before: 97.6, after: 97.8 },
  { id: 14, before: 95, after: 92.5 },
  { id: 15, before: 96.8, after: 97.2 },
];

export const DEFAULT_SIGNATURES: RankSignatures = {
  leader: ["Абсолютный чемпион!", "Отличный рост!", "Эталон доступности", "Уверенный результат"],
  laggard: ["Самое сильное падение", "Низкий показатель", "Нужно исправить", "Обратить внимание"],
};

export const REMOVED_SIGNATURES = new Set([
  "Сильная позиция",
  "Достойный финиш",
  "Выше планки команды",
  "Нужен разбор причин",
  "Точка роста",
  "Можно наверстать",
  "Стоит усилить работу",
  "Есть запас для улучшения",
  "Пора закрыть разрыв",
]);

export const signatureGroups = [
  {
    title: "Похвальные",
    phrases: [
      "Абсолютный чемпион!",
      "Отличный рост!",
      "Эталон доступности",
      "Уверенный результат",
      "Образцовый показатель",
      "Лучший результат!",
      "Блестящая работа!",
      "Пример для команды",
      "Стабильно высоко",
      "Так держать!",
    ],
  },
  {
    title: "Мотивационные",
    phrases: [
      "Самое сильное падение",
      "Низкий показатель",
      "Нужно исправить",
      "Обратить внимание",
      "Требует внимания",
      "Нужен план действий",
      "Есть куда расти",
      "Пора подтянуть",
      "Ждём улучшений",
      "Зона риска",
    ],
  },
] as const;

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

export const getLaggards = (list: Department[]) => {
  const leaderIds = new Set(getLeaders(list).map(({ id }) => id));
  return [...list].filter(({ id }) => !leaderIds.has(id)).sort((a, b) => a.after - b.after || a.id - b.id).slice(0, 4);
};

export function rankPlaces(list: Department[]) {
  const places = new Map<number, RankPlace>();
  getLeaders(list).forEach((item, index) => places.set(item.id, { kind: "leader", place: index + 1 }));
  getLaggards(list).forEach((item, index) => places.set(item.id, { kind: "laggard", place: index + 1 }));
  return places;
}

export function placeLabel({ kind, place }: RankPlace) {
  return `${kind === "leader" ? "Лидер" : "Отстающий"} ${place}`;
}

export function signatureFor(signatures: RankSignatures, place: RankPlace | undefined) {
  return place ? signatures[place.kind][place.place - 1].trim() : "";
}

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
