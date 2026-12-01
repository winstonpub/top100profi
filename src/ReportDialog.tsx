import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { difference, formatDate, percent, rankPlaces, signatureFor, signedChange } from "./dashboard-data";
import type { Department } from "./dashboard-data";
import { useReport } from "./report-context";

type Props = {
  item: Department | null;
  onClose: () => void;
  onShowChart: (id: number) => void;
};

export default function ReportDialog({ item, onClose, onShowChart }: Props) {
  const { dates, departments, signatures } = useReport();
  const modal = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    if (item && !dialog.open) dialog.showModal();
    if (item) closeButton.current?.focus();
    if (!item && dialog.open) dialog.close();
  }, [item]);

  const delta = item ? difference(item) : 0;

  return (
    <dialog
      ref={modal}
      className="report-dialog report-dialog--compact"
      aria-labelledby="dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dialog-inner">
        <button ref={closeButton} type="button" className="dialog-close" aria-label="Закрыть" onClick={onClose}><X size={21} /></button>
        {item && (
          <>
            <p className="dialog-kicker">ТОП-100 ПРОФИ</p>
            <h2 id="dialog-title">Отдел {item.id}</h2>
            <p className="dialog-description">{signatureFor(signatures, rankPlaces(departments).get(item.id)) || "Доступность товара на две выбранные даты."}</p>
            <div className="department-metrics">
              <div><span>{formatDate(dates.before)}</span><strong>{percent(item.before)}</strong><i style={{ width: `${item.before}%` }} /></div>
              <div><span>{formatDate(dates.after)}</span><strong>{percent(item.after)}</strong><i style={{ width: `${item.after}%` }} /></div>
            </div>
            <div className="department-delta">
              <span>Изменение</span>
              <strong className={delta < 0 ? "is-down" : "is-up"}>
                {delta < 0 ? <ArrowDownRight size={17} /> : delta > 0 ? <ArrowUpRight size={17} /> : <Minus size={17} />}
                {signedChange(delta)}
              </strong>
            </div>
            <button type="button" className="dialog-primary" onClick={() => onShowChart(item.id)}>Показать на графике <ArrowRight size={16} /></button>
          </>
        )}
      </div>
    </dialog>
  );
}
