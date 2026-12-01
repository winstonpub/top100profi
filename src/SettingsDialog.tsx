import { ChevronDown, RotateCcw, Save, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { DEFAULT_CRITICAL_THRESHOLD, DEFAULT_DATES, DEFAULT_SIGNATURES, defaultDepartments, formatDate, percent, placeLabel, rankPlaces, signedChange, signatureGroups } from "./dashboard-data";
import type { Department, RankSignatures } from "./dashboard-data";
import { normalizeSignatures, useReport } from "./report-context";

type DraftRow = { id: number; before: string; after: string };
type Props = { open: boolean; onClose: () => void };

const parseValue = (value: string) => Number(value.replace(",", "."));
const isValidValue = (value: number) => Number.isFinite(value) && value >= 0 && value <= 100;
const round2 = (value: number) => Math.round(value * 100) / 100;
const toDraft = (list: Pick<Department, "id" | "before" | "after">[]): DraftRow[] =>
  list.map(({ id, before, after }) => ({ id, before: before.toFixed(2), after: after.toFixed(2) }));

function cloneSignatures(signatures: RankSignatures): RankSignatures {
  return { leader: [...signatures.leader], laggard: [...signatures.laggard] };
}

function SignatureField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  const place = () => {
    if (!root.current) return;
    const dialogInner = (root.current.closest(".dialog-inner") || root.current.closest(".report-dialog")) as HTMLElement | null;
    if (!dialogInner) return;
    setPortalTarget(dialogInner);

    const dialogRect = dialogInner.getBoundingClientRect();
    const fieldRect = root.current.getBoundingClientRect();

    const menuWidth = Math.min(270, dialogRect.width - 24);
    let left = fieldRect.right - dialogRect.left - menuWidth;
    if (left + menuWidth > dialogRect.width - 12) {
      left = dialogRect.width - 12 - menuWidth;
    }
    if (left < 12) {
      left = 12;
    }

    const spaceBelow = dialogRect.bottom - fieldRect.bottom;
    const spaceAbove = fieldRect.top - dialogRect.top;
    const upward = spaceBelow < 210 && spaceAbove > spaceBelow;

    const maxHeight = Math.max(140, Math.min(330, (upward ? spaceAbove : spaceBelow) - 14));
    const top = upward
      ? fieldRect.top - dialogRect.top - maxHeight - 4
      : fieldRect.bottom - dialogRect.top + 4;

    setMenuStyle({
      position: "absolute",
      left,
      top,
      width: menuWidth,
      maxHeight,
      zIndex: 150,
    });
  };

  useEffect(() => {
    if (!open) return;
    place();

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (root.current && !root.current.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside, true);
    document.addEventListener("touchstart", handleOutside, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", place);

    const scrollContainer = root.current?.closest(".settings-scroll");
    if (scrollContainer) {
      scrollContainer.addEventListener("scroll", place, { passive: true });
    }

    return () => {
      document.removeEventListener("mousedown", handleOutside, true);
      document.removeEventListener("touchstart", handleOutside, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", place);
      if (scrollContainer) {
        scrollContainer.removeEventListener("scroll", place);
      }
    };
  }, [open]);

  return (
    <div className="signature-field" ref={root}>
      <input
        type="text"
        value={value}
        maxLength={48}
        placeholder="Своя подпись"
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        aria-label={`${label}: выбрать из списка`}
        aria-expanded={open}
        onClick={() => {
          if (!open) place();
          setOpen((current) => !current);
        }}
      >
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && portalTarget && createPortal(
        <div
          ref={menuRef}
          className="signature-menu"
          style={menuStyle}
          role="listbox"
          aria-label={label}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {signatureGroups.map((group) => (
            <div key={group.title} role="group" aria-label={group.title}>
              <p>{group.title}</p>
              {group.phrases.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  role="option"
                  aria-selected={value === phrase}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange(phrase);
                    setOpen(false);
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange(phrase);
                    setOpen(false);
                  }}
                >
                  {phrase}
                </button>
              ))}
            </div>
          ))}
        </div>,
        portalTarget,
      )}
    </div>
  );
}

export default function SettingsDialog({ open, onClose }: Props) {
  const { departments, dates, criticalThreshold, signatures, saveReport } = useReport();
  const modal = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [dateBefore, setDateBefore] = useState("");
  const [dateAfter, setDateAfter] = useState("");
  const [criticalInput, setCriticalInput] = useState(String(DEFAULT_CRITICAL_THRESHOLD));
  const [draftSignatures, setDraftSignatures] = useState<RankSignatures>(DEFAULT_SIGNATURES);
  const [error, setError] = useState("");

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
      setCriticalInput(String(criticalThreshold));
      setDraftSignatures(cloneSignatures(signatures));
      setError("");
    }
    // Черновик создаётся заново при каждом открытии окна.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const parsed = rows.map((row) => ({ id: row.id, before: parseValue(row.before), after: parseValue(row.after) }));
  const valid = rows.length > 0 && parsed.every((row) => isValidValue(row.before) && isValidValue(row.after));
  const totalOf = (key: "before" | "after") =>
    parsed.reduce((sum, row) => sum + (isValidValue(row[key]) ? row[key] : 0), 0) / Math.max(1, parsed.length);
  const totalBefore = totalOf("before");
  const totalAfter = totalOf("after");
  const totalDelta = totalAfter - totalBefore;

  function updateRow(id: number, key: "before" | "after", value: string) {
    setRows((previous) => previous.map((row) => row.id === id ? { ...row, [key]: value } : row));
  }

  function resetDraft() {
    setRows(toDraft(defaultDepartments));
    setDateBefore(DEFAULT_DATES.before);
    setDateAfter(DEFAULT_DATES.after);
    setCriticalInput(String(DEFAULT_CRITICAL_THRESHOLD));
    setDraftSignatures(cloneSignatures(DEFAULT_SIGNATURES));
    setError("");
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
    const nextCriticalThreshold = parseValue(criticalInput);
    if (!criticalInput.trim() || !isValidValue(nextCriticalThreshold)) {
      setError("Критический показатель должен быть числом от 0 до 100 п.п.");
      return;
    }
    saveReport(
      parsed.map((row) => ({ id: row.id, before: round2(row.before), after: round2(row.after) })),
      { before: dateBefore, after: dateAfter },
      round2(nextCriticalThreshold),
      normalizeSignatures(draftSignatures),
    );
    onClose();
  }

  return (
    <dialog
      ref={modal}
      className="report-dialog report-dialog--brand report-dialog--settings"
      aria-labelledby="settings-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dialog-inner">
        <button ref={closeButton} type="button" className="dialog-close" aria-label="Закрыть" onClick={onClose}>
          <X size={21} />
        </button>

        <p className="dialog-kicker">Редактирование отчёта</p>
        <h2 id="settings-title">Настройки</h2>
        <p className="dialog-description">
          Измените проценты отделов и даты сравнения. После сохранения обновятся лидеры, отстающие, общий показатель и график.
        </p>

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
              <span className="settings-delta-head">Изменение</span>
              <span>Место в топе</span>
              <span>Подпись</span>
            </div>
            {rows.map((row) => {
              const before = parseValue(row.before);
              const after = parseValue(row.after);
              const delta = isValidValue(before) && isValidValue(after) ? after - before : null;
              const place = isValidValue(before) && isValidValue(after) ? rankPlaces(parsed.filter((item) => isValidValue(item.before) && isValidValue(item.after))).get(row.id) : undefined;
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
                  <span className={`rank-place${place ? ` rank-place--${place.kind}` : ""}`}>{place ? placeLabel(place) : "—"}</span>
                  {place ? (
                    <SignatureField
                      value={draftSignatures[place.kind][place.place - 1]}
                      label={`Подпись, ${placeLabel(place)}`}
                      onChange={(value) => setDraftSignatures((current) => {
                        const next = cloneSignatures(current);
                        next[place.kind][place.place - 1] = value;
                        return next;
                      })}
                    />
                  ) : <span className="signature-empty">—</span>}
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

        <div className="settings-critical">
          <div>
            <label htmlFor="critical-threshold">Критический показатель</label>
            <p id="critical-help">Порог роста или падения для маркеров на графике</p>
          </div>
          <div className="settings-critical-value">
            <input
              id="critical-threshold"
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="0.01"
              value={criticalInput}
              onChange={(event) => setCriticalInput(event.target.value)}
              aria-describedby="critical-help"
            />
            <span>п.п.</span>
          </div>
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
