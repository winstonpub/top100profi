import { ExternalLink, LoaderCircle, RotateCcw, Save, Table, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_DATES, defaultDepartments, formatDate, percent, signedChange } from "./dashboard-data";
import type { Department } from "./dashboard-data";
import { useReport } from "./report-context";

type DraftRow = { id: number; before: string; after: string };
type Props = { open: boolean; onClose: () => void };

const parseValue = (value: string) => Number(value.replace(",", "."));
const isValidValue = (value: number) => Number.isFinite(value) && value >= 0 && value <= 100;
const round2 = (value: number) => Math.round(value * 100) / 100;
const toDraft = (list: Pick<Department, "id" | "before" | "after">[]): DraftRow[] =>
  list.map(({ id, before, after }) => ({ id, before: before.toFixed(2), after: after.toFixed(2) }));

export default function SettingsDialog({ open, onClose }: Props) {
  const { departments, dates, sheet, saveReport, connectSheet } = useReport();
  const modal = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [dateBefore, setDateBefore] = useState("");
  const [dateAfter, setDateAfter] = useState("");
  const [error, setError] = useState("");
  const [tableOpen, setTableOpen] = useState(false);
  const [tableUrl, setTableUrl] = useState("");

  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (open) closeButton.current?.focus();
    if (!open && dialog.open) dialog.close();
    if (open) {
      setRows(toDraft(departments));
      setDateBefore(dates.before);
      setDateAfter(dates.after);
      setError("");
      setTableUrl(sheet.url);
      setTableOpen(false);
    }
    // Черновик создаётся заново при каждом открытии окна.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (tableOpen) linkInput.current?.focus();
  }, [tableOpen]);

  const parsed = rows.map((row) => ({ id: row.id, before: parseValue(row.before), after: parseValue(row.after) }));
  const valid = rows.length > 0 && parsed.every((row) => isValidValue(row.before) && isValidValue(row.after));
  const totalOf = (key: "before" | "after") =>
    parsed.reduce((sum, row) => sum + (isValidValue(row[key]) ? row[key] : 0), 0) / Math.max(1, parsed.length);
  const totalBefore = totalOf("before");
  const totalAfter = totalOf("after");
  const totalDelta = totalAfter - totalBefore;

  const statusTone = sheet.status === "error" ? "error" : sheet.status === "ready" ? "done" : "loading";
  const statusText = sheet.status === "loading" ? "Загружаем таблицу…" : sheet.message;

  function updateRow(id: number, key: "before" | "after", value: string) {
    setRows((previous) => previous.map((row) => row.id === id ? { ...row, [key]: value } : row));
  }

  function resetDraft() {
    setRows(toDraft(defaultDepartments));
    setDateBefore(DEFAULT_DATES.before);
    setDateAfter(DEFAULT_DATES.after);
    setError("");
  }

  async function loadFromTable() {
    try {
      const data = await connectSheet(tableUrl);
      setRows(toDraft(data.departments));
      setDateBefore(data.dates.before);
      setDateAfter(data.dates.after);
      setError("");
    } catch {
      // Сообщение об ошибке уже выведено в статусе подключения.
    }
  }

  function save() {
    if (!dateBefore || !dateAfter) {
      setError("Выберите обе даты сравнения.");
      return;
    }
    if (dateAfter < dateBefore) {
      setError("Текущий срез не может быть раньше прошлого.");
      return;
    }
    if (!valid) {
      setError("Проценты должны быть числами от 0 до 100.");
      return;
    }
    const notes = new Map(departments.map((item) => [item.id, item.note]));
    saveReport(
      parsed.map((row) => ({ id: row.id, before: round2(row.before), after: round2(row.after), note: notes.get(row.id) })),
      { before: dateBefore, after: dateAfter },
    );
    onClose();
  }

  return (
    <dialog
      ref={modal}
      className="report-dialog report-dialog--settings"
      aria-labelledby="settings-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dialog-inner">
        <div className="dialog-corner">
          <button ref={closeButton} type="button" className="dialog-close" aria-label="Закрыть" onClick={onClose}>
            <X size={21} />
          </button>
          <button
            type="button"
            className="sheet-toggle"
            aria-expanded={tableOpen}
            aria-controls="sheet-panel"
            onClick={() => setTableOpen((value) => !value)}
          >
            <Table size={16} strokeWidth={1.8} aria-hidden="true" /> Таблица
          </button>
        </div>

        <p className="dialog-kicker">Редактирование отчёта</p>
        <h2 id="settings-title">Настройки</h2>
        <p className="dialog-description">
          Измените проценты отделов и даты сравнения. После сохранения обновятся лидеры, отстающие, общий показатель и график.
        </p>

        {tableOpen && (
          <div className="sheet-panel" id="sheet-panel">
            <label className="field">
              <span>Ссылка на Google Таблицу</span>
              <div className="sheet-row">
                <input
                  ref={linkInput}
                  type="url"
                  inputMode="url"
                  spellCheck={false}
                  placeholder="https://docs.google.com/spreadsheets/d/…"
                  value={tableUrl}
                  onChange={(event) => setTableUrl(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter") void loadFromTable(); }}
                />
                <button
                  type="button"
                  className="dialog-primary"
                  aria-disabled={sheet.status === "loading"}
                  onClick={() => void loadFromTable()}
                >
                  {sheet.status === "loading" && <LoaderCircle className="animate-spin motion-reduce:animate-none" size={15} aria-hidden="true" />}
                  Загрузить
                </button>
              </div>
            </label>

            {statusText && <p className={`sheet-status sheet-status--${statusTone}`} role="status">{statusText}</p>}
            {sheet.url && (
              <a className="sheet-link" href={sheet.url} target="_blank" rel="noreferrer">
                <ExternalLink size={13} aria-hidden="true" /> Открыть таблицу
              </a>
            )}

            <div className="sheet-map">
              <p className="sheet-map-title">Как заполнить таблицу · лист 1 · диапазон A1:C16</p>
              <table>
                <thead>
                  <tr><th aria-hidden="true" /><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th></tr>
                </thead>
                <tbody>
                  <tr><th scope="row">1</th><td>Отдел</td><td>2025-11-03</td><td>2025-12-01</td></tr>
                  <tr><th scope="row">2</th><td>1</td><td>98.00</td><td>94.80</td></tr>
                  <tr><th scope="row">3</th><td>2</td><td>95.30</td><td>96.40</td></tr>
                  <tr><th scope="row">…</th><td>…</td><td>…</td><td>…</td></tr>
                  <tr><th scope="row">16</th><td>15</td><td>96.80</td><td>97.20</td></tr>
                </tbody>
              </table>
              <ul className="sheet-notes">
                <li>B1 и C1 — даты срезов, удобнее всего в формате ГГГГ-ММ-ДД.</li>
                <li>Строки 2–16 — отделы 1–15: процент на первую дату и на вторую.</li>
                <li>Доступ: «Файл → Доступ» — «Все, у кого есть ссылка», режим «Читатель».</li>
                <li>Лишние столбцы и строки не мешают — читаются только A, B и C.</li>
              </ul>
            </div>
          </div>
        )}

        <div className="settings-dates">
          <label className="field">
            <span>Прошлый срез</span>
            <input type="date" value={dateBefore} onChange={(event) => setDateBefore(event.target.value)} />
          </label>
          <label className="field">
            <span>Текущий срез</span>
            <input type="date" value={dateAfter} onChange={(event) => setDateAfter(event.target.value)} />
          </label>
        </div>

        <div className="settings-table">
          <div className="settings-scroll">
            <div className="settings-head">
              <span>Отдел</span>
              <span>{dateBefore ? formatDate(dateBefore) : "Первая дата"}</span>
              <span>{dateAfter ? formatDate(dateAfter) : "Вторая дата"}</span>
              <span className="settings-delta-head">Изм.</span>
            </div>
            {rows.map((row) => {
              const before = parseValue(row.before);
              const after = parseValue(row.after);
              const delta = isValidValue(before) && isValidValue(after) ? after - before : null;
              return (
                <div className="settings-row" key={row.id}>
                  <span className="settings-row-name">Отдел {row.id}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step={0.01}
                    value={row.before}
                    aria-label={`Отдел ${row.id}, ${dateBefore ? formatDate(dateBefore) : "первая дата"}`}
                    onChange={(event) => updateRow(row.id, "before", event.target.value)}
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step={0.01}
                    value={row.after}
                    aria-label={`Отдел ${row.id}, ${dateAfter ? formatDate(dateAfter) : "вторая дата"}`}
                    onChange={(event) => updateRow(row.id, "after", event.target.value)}
                  />
                  <span className={`settings-delta ${delta === null ? "" : delta < 0 ? "is-down" : "is-up"}`}>
                    {delta === null ? "—" : signedChange(delta)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="settings-total">
          <span>Общий показатель</span>
          <strong>{valid ? `${percent(totalBefore, 1)} → ${percent(totalAfter, 1)}` : "—"}</strong>
          <span className={`settings-delta ${valid ? totalDelta < 0 ? "is-down" : "is-up" : ""}`}>
            {valid ? signedChange(totalDelta, 1) : ""}
          </span>
        </div>

        {error && <p className="settings-error" role="alert">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="dialog-primary" onClick={save}><Save size={16} /> Сохранить</button>
          <button type="button" className="dialog-secondary" onClick={resetDraft}><RotateCcw size={15} /> Сбросить</button>
        </div>
      </div>
    </dialog>
  );
}
