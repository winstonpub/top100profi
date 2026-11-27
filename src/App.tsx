import { Activity, ArrowDown, ArrowDownRight, ArrowRight, ArrowUpRight, Crown, Download, Minus, Settings, TriangleAlert, Trophy } from "lucide-react";
import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import AvailabilityChart from "./AvailabilityChart";
import DownloadDialog from "./DownloadDialog";
import ReportDialog from "./ReportDialog";
import SettingsDialog from "./SettingsDialog";
import brandUrl from "./assets/brand.svg";
import laggardImage from "./assets/images/laggard.webp";
import leaderImage from "./assets/images/leader.webp";
import starImage from "./assets/images/star.webp";
import trophyImage from "./assets/images/trophy.webp";
import warningImage from "./assets/images/warning.webp";
import { average, difference, formatDate, formatDateCompact, getLaggards, getLeaders, percent, signedChange } from "./dashboard-data";
import type { Department } from "./dashboard-data";
import { useReport } from "./report-context";

const confetti = [
  [3, 21, 12, -29, 0], [9, 56, 6, 38, 1], [15, 18, 23, -36, 2],
  [22, 44, 8, 52, 3], [31, 14, 6, 31, 0], [42, 27, 4, -38, 1],
  [56, 16, 9, -36, 1], [67, 40, 5, 22, 2], [78, 21, 12, -32, 0],
  [88, 41, 21, 23, 3], [94, 22, 6, -36, 1], [98, 76, 13, 42, 2],
  [4, 121, 8, -38, 2], [7, 180, 16, 23, 3], [1, 218, 8, -30, 0],
  [12, 204, 5, 16, 1], [22, 208, 8, -34, 0], [35, 236, 5, 42, 2],
  [48.1, 244, 14, 48, 3], [51.8, 294, 9, -32, 1], [72, 216, 11, 32, 1],
  [85, 212, 8, -33, 0], [94, 195, 11, 45, 0], [98, 226, 13, -31, 1],
  [2, 296, 8, 35, 3], [49.8, 375, 10, -27, 2], [97.5, 326, 7, 54, 3],
  [1.4, 444, 9, -28, 1], [98.2, 490, 12, -22, 0], [50.4, 500, 6, 36, 3],
  [2.8, 573, 16, 34, 0], [10, 601, 6, -37, 1], [35, 580, 8, -39, 2],
  [45, 625, 7, -31, 3], [52, 581, 16, 40, 2], [68, 612, 7, 36, 1],
  [86, 599, 11, -28, 0], [95.3, 581, 16, 31, 3],
];
const confettiColors = ["#ffbd58", "#6ceaa6", "#fc6583", "#438fff"];

function Confetti() {
  return (
    <div className="stage-atmosphere" aria-hidden="true">
      {confetti.map(([x, y, width, angle, color], index) => (
        <i
          key={index}
          className={`${width <= 7 ? "stage-spark" : "stage-confetto"}${index % 6 === 0 ? " stage-twinkle" : ""}`}
          style={{
            "--x": `${x}%`, "--y": `${y}px`, "--size": `${width}px`, "--angle": `${angle}deg`,
            "--paper": confettiColors[color], "--delay": `${-(index % 7) * .82}s`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

function IceType({ children }: { children: string }) {
  return <span className="ice-type">{children}<span className="ice-type-face" aria-hidden="true">{children}</span></span>;
}

function Summary() {
  const { departments, dates } = useReport();
  const before = average(departments, "before");
  const after = average(departments, "after");
  const change = Number((after - before).toFixed(1));
  return (
    <div className="summary" role="group" aria-label={`Общий показатель: ${formatDate(dates.before)} — ${percent(before, 1)}, ${formatDate(dates.after)} — ${percent(after, 1)}, ${signedChange(change, 1)}`}>
      <span className="summary-symbol"><Activity size={21} strokeWidth={1.8} aria-hidden="true" /></span>
      <div className="summary-main">
        <p>Общий показатель</p>
        <div className="summary-values">
          <span className="summary-before">{percent(before, 1)}</span>
          <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
          <strong className={change < 0 ? "is-down" : "is-up"}>{percent(after, 1)}</strong>
        </div>
      </div>
      <span className={`summary-delta ${change < 0 ? "is-down" : "is-up"}`}>
        {change < 0 ? <ArrowDownRight size={14} /> : change > 0 ? <ArrowUpRight size={14} /> : <Minus size={14} />}
        {signedChange(change, 1)}
      </span>
    </div>
  );
}

type RankPanelProps = {
  variant: "leader" | "risk";
  entries: Department[];
  onSelect: (item: Department) => void;
};

function RankPanel({ variant, entries, onSelect }: RankPanelProps) {
  const { dates } = useReport();
  const isLeader = variant === "leader";
  return (
    <article className={`rank-panel rank-panel--${variant}`} aria-labelledby={`rank-title-${variant}`}>
      <div className="rank-plane">
        <div className="rank-frame" aria-hidden="true" />
        <div className="rank-content">
          <header className="rank-heading">
            {isLeader ? <Trophy aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />}
            <h2 id={`rank-title-${variant}`}>{isLeader ? "Лидеры" : "Отстающие"}</h2>
          </header>
          <ol className="rank-list">
            {entries.map((item, index) => {
              const change = difference(item);
              const status = change < 0 ? "is-down" : "is-up";
              const Icon = index === 0 && isLeader ? Crown : change < 0 ? ArrowDownRight : change > 0 ? ArrowUpRight : Minus;
              return (
                <li key={item.id}>
                  <button type="button" className="rank-row" onClick={() => onSelect(item)} aria-label={`Отдел ${item.id}, ${percent(item.after)}. Подробнее`}>
                    <span className={`rank-row-icon ${index === 0 && isLeader ? "rank-row-icon--gold" : status}`}><Icon size={17} strokeWidth={2.1} aria-hidden="true" /></span>
                    <span className="rank-row-label">
                      <strong>Отдел {item.id}</strong>
                      <small className={item.note ? "rank-note" : ""}>{item.note ?? `${formatDateCompact(dates.before)} · ${percent(item.before)}`}</small>
                    </span>
                    <span className="rank-value">{percent(item.after)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="rank-art" aria-hidden="true">
        {isLeader ? (
          <>
            <img className="rank-star rank-star--top" src={starImage} alt="" />
            <img className="rank-star rank-star--low" src={starImage} alt="" />
            <span className="rank-star-spark rank-star-spark--one" />
            <span className="rank-star-spark rank-star-spark--two" />
          </>
        ) : (
          <>
            <ArrowDown className="rank-arrow rank-arrow--top" strokeWidth={1.25} />
            <ArrowDown className="rank-arrow rank-arrow--low" strokeWidth={1.45} />
          </>
        )}
        <img className="rank-person" src={isLeader ? leaderImage : laggardImage} alt="" width={isLeader ? 579 : 659} height={1050} fetchPriority="high" />
        <img className="rank-emblem" src={isLeader ? trophyImage : warningImage} alt="" />
      </div>
    </article>
  );
}

export default function App() {
  const { departments } = useReport();
  const stage = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Department | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [pinned, setPinned] = useState<number | null>(null);

  const leaders = getLeaders(departments);
  const laggards = getLaggards(departments);

  function showOnChart(id: number) {
    setSelected(null);
    setPinned(id);
    if (window.location.hash !== "#dynamics") window.history.pushState(null, "", "#dynamics");
    window.requestAnimationFrame(() => {
      document.getElementById(`department-point-${id}`)?.focus({ preventScroll: true });
      document.getElementById("dynamics")?.scrollIntoView({ block: "start" });
    });
  }

  return (
    <>
      <a href="#main-content" className="skip-link">К содержанию</a>
      <header className="topbar">
        <div className="layout topbar-inner">
          <a href="#overview" className="brand" aria-label="Доступность товара, ТОП-100 ПРОФИ — наверх">
            <img className="brand-logo" src={brandUrl} alt="" aria-hidden="true" />
            <span className="brand-word">ДОСТУПНОСТЬ ТОВАРА <span className="brand-count">ТОП-100 ПРОФИ</span></span>
          </a>
          <div className="header-actions">
            <button className="header-action header-action--primary" type="button" onClick={() => setDownloadOpen(true)}>
              <Download size={17} strokeWidth={1.8} aria-hidden="true" /> <span>Скачать</span>
            </button>
            <button className="header-action" type="button" onClick={() => setSettingsOpen(true)}>
              <Settings size={17} strokeWidth={1.8} aria-hidden="true" /> <span>Настройки</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <div id="overview" className="dashboard-stage" ref={stage}>
          <Confetti />
          <div className="layout stage-layout">
            <header className="report-heading">
              <div className="report-block">
                <div className="report-main">
                  <h1><IceType>ДОСТУПНОСТЬ ТОВАРА</IceType></h1>
                </div>
                <div className="report-line">
                  <p className="report-title"><IceType>ТОП-100 ПРОФИ</IceType></p>
                  <Summary />
                </div>
              </div>
            </header>

            <section className="rank-grid" aria-label="Рейтинг отделов">
              <RankPanel variant="leader" entries={leaders} onSelect={setSelected} />
              <RankPanel variant="risk" entries={laggards} onSelect={setSelected} />
            </section>

            <AvailabilityChart pinned={pinned} onPin={setPinned} />
          </div>
        </div>
      </main>

      <ReportDialog item={selected} onClose={() => setSelected(null)} onShowChart={showOnChart} />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <DownloadDialog open={downloadOpen} onClose={() => setDownloadOpen(false)} getSource={() => stage.current} />
    </>
  );
}
