import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { toDateInputValue } from "../../utils/slots";
import { weekdayShort } from "../../data/business";

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const MONTH_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function monthGridCells(viewYear: number, viewMonth: number) {
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const mondayFirstOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: mondayFirstOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toDateInputValue(new Date(viewYear, viewMonth, i + 1))),
  ];
  return cells;
}

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    }
    document.addEventListener("pointerdown", handle);
    return () => document.removeEventListener("pointerdown", handle);
  }, [onOutside]);
  return ref;
}

function MonthNav({
  viewYear,
  viewMonth,
  onPrev,
  onNext,
}: {
  viewYear: number;
  viewMonth: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <button
        type="button"
        onClick={onPrev}
        className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-blush-100 text-rose-700"
        aria-label="Mês anterior"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <p className="font-display text-base text-rose-800">
        {MONTH_NAMES[viewMonth]} {viewYear}
      </p>
      <button
        type="button"
        onClick={onNext}
        className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-blush-100 text-rose-700"
        aria-label="Próximo mês"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function WeekdayRow() {
  return (
    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-ink-500 mb-1.5">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => (
        <span key={d}>{weekdayShort[d as 0 | 1 | 2 | 3 | 4 | 5 | 6]}</span>
      ))}
    </div>
  );
}

function PopoverShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Celular: folha deslizando de baixo, com rolagem própria — o popover
          inline não cabia na tela quando aberto mais abaixo na página. */}
      <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} />
      <div
        className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-blush-200 bg-white p-4 shadow-soft
          lg:absolute lg:inset-x-auto lg:bottom-auto lg:top-full lg:left-0 lg:z-20 lg:mt-2 lg:w-[19rem] lg:max-w-[calc(100vw-2rem)]
          lg:max-h-none lg:overflow-visible lg:rounded-2xl lg:border lg:shadow-soft"
        style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center justify-between mb-2 lg:hidden">
          <p className="font-display text-base text-rose-800">{title}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-500 hover:bg-blush-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

function TriggerButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-11 w-full items-center gap-2 rounded-lg border-2 px-3 text-sm font-semibold transition-colors ${
        disabled
          ? "border-blush-200 bg-blush-50/60 text-ink-500/60 cursor-not-allowed"
          : "border-rose-400 bg-blush-50 text-rose-800 hover:bg-blush-100 hover:border-rose-500 active:bg-blush-100"
      }`}
    >
      <CalendarDays className={`h-4 w-4 shrink-0 ${disabled ? "text-ink-500/40" : "text-rose-600"}`} />
      <span className="truncate">{label}</span>
    </button>
  );
}

export function DayPicker({
  value,
  onChange,
  minDate,
  renderTrigger,
  wrapperClassName,
  disabled,
}: {
  value: string;
  onChange: (date: string) => void;
  minDate?: string;
  renderTrigger?: (open: () => void, label: string) => React.ReactNode;
  wrapperClassName?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [y, m] = value.split("-").map(Number);
  const [viewYear, setViewYear] = useState(y);
  const [viewMonth, setViewMonth] = useState(m - 1);
  const ref = useClickOutside(() => setOpen(false));

  function openPicker() {
    if (disabled) return;
    const [cy, cm] = value.split("-").map(Number);
    setViewYear(cy);
    setViewMonth(cm - 1);
    setOpen((v) => !v);
  }

  function shiftMonth(delta: number) {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }

  const cells = useMemo(() => monthGridCells(viewYear, viewMonth), [viewYear, viewMonth]);
  const label = new Date(y, m - 1, Number(value.split("-")[2])).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div ref={ref} className={wrapperClassName ?? "relative w-full sm:w-64"}>
      {renderTrigger ? (
        renderTrigger(openPicker, label)
      ) : (
        <TriggerButton label={label} onClick={openPicker} disabled={disabled} />
      )}
      {open && !disabled && (
        <PopoverShell title="Escolher dia" onClose={() => setOpen(false)}>
          <MonthNav viewYear={viewYear} viewMonth={viewMonth} onPrev={() => shiftMonth(-1)} onNext={() => shiftMonth(1)} />
          <WeekdayRow />
          <div className="grid grid-cols-7 gap-1">
            {cells.map((date, i) => {
              if (!date) return <div key={`e-${i}`} />;
              const isSelected = date === value;
              const isToday = date === toDateInputValue(new Date());
              const disabled = !!minDate && date < minDate;
              return (
                <button
                  key={date}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(date);
                    setOpen(false);
                  }}
                  className={`aspect-square rounded-lg text-sm font-medium transition-colors flex items-center justify-center
                    ${isSelected ? "bg-rose-600 text-white" : ""}
                    ${!isSelected && !disabled ? "hover:bg-blush-100 text-ink-900" : ""}
                    ${disabled ? "text-ink-500/30 cursor-not-allowed line-through decoration-1" : ""}
                    ${!isSelected && !disabled && isToday ? "ring-1 ring-inset ring-rose-300" : ""}
                  `}
                >
                  {Number(date.split("-")[2])}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              onChange(toDateInputValue(new Date()));
              setOpen(false);
            }}
            className="mt-3 w-full min-h-9 rounded-lg text-sm font-semibold text-rose-600 hover:bg-blush-50"
          >
            Hoje
          </button>
        </PopoverShell>
      )}
    </div>
  );
}

export function MonthPicker({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const [open, setOpen] = useState(false);
  const [y, m] = value.split("-").map(Number);
  const [viewYear, setViewYear] = useState(y);
  const ref = useClickOutside(() => setOpen(false));

  function openPicker() {
    setViewYear(Number(value.split("-")[0]));
    setOpen((v) => !v);
  }

  const label = `${MONTH_NAMES[m - 1]} ${y}`;

  return (
    <div ref={ref} className="relative w-full sm:w-64">
      <TriggerButton label={label} onClick={openPicker} />
      {open && (
        <PopoverShell title="Escolher mês" onClose={() => setOpen(false)}>
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewYear((v) => v - 1)}
              className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-blush-100 text-rose-700"
              aria-label="Ano anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="font-display text-base text-rose-800">{viewYear}</p>
            <button
              type="button"
              onClick={() => setViewYear((v) => v + 1)}
              className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-blush-100 text-rose-700"
              aria-label="Próximo ano"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MONTH_SHORT.map((label, i) => {
              const monthValue = `${viewYear}-${String(i + 1).padStart(2, "0")}`;
              const isSelected = monthValue === value;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    onChange(monthValue);
                    setOpen(false);
                  }}
                  className={`min-h-10 rounded-lg text-sm font-medium transition-colors ${
                    isSelected ? "bg-rose-600 text-white" : "hover:bg-blush-100 text-ink-900"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </PopoverShell>
      )}
    </div>
  );
}

const rangePresets: { label: string; get: () => [string, string] }[] = [
  {
    label: "Hoje",
    get: () => {
      const t = toDateInputValue(new Date());
      return [t, t];
    },
  },
  {
    label: "Esta semana",
    get: () => {
      const now = new Date();
      const mondayOffset = (now.getDay() + 6) % 7;
      const monday = new Date(now);
      monday.setDate(now.getDate() - mondayOffset);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return [toDateInputValue(monday), toDateInputValue(sunday)];
    },
  },
  {
    label: "Este mês",
    get: () => {
      const now = new Date();
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return [toDateInputValue(from), toDateInputValue(to)];
    },
  },
  {
    label: "Mês passado",
    get: () => {
      const now = new Date();
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const to = new Date(now.getFullYear(), now.getMonth(), 0);
      return [toDateInputValue(from), toDateInputValue(to)];
    },
  },
];

export function RangePicker({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(Number(from.split("-")[0]));
  const [viewMonth, setViewMonth] = useState(Number(from.split("-")[1]) - 1);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [pickingEnd, setPickingEnd] = useState(false);
  const ref = useClickOutside(() => setOpen(false));

  function openPicker() {
    setDraftFrom(from);
    setDraftTo(to);
    setPickingEnd(false);
    setViewYear(Number(from.split("-")[0]));
    setViewMonth(Number(from.split("-")[1]) - 1);
    setOpen((v) => !v);
  }

  function shiftMonth(delta: number) {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }

  function pickDay(date: string) {
    if (!pickingEnd) {
      setDraftFrom(date);
      setDraftTo(date);
      setPickingEnd(true);
    } else if (date < draftFrom) {
      setDraftFrom(date);
      setDraftTo(draftFrom);
      setPickingEnd(false);
    } else {
      setDraftTo(date);
      setPickingEnd(false);
    }
  }

  function applyPreset(preset: (typeof rangePresets)[number]) {
    const [f, t] = preset.get();
    onChange(f, t);
    setOpen(false);
  }

  function apply() {
    onChange(draftFrom, draftTo);
    setOpen(false);
  }

  const cells = useMemo(() => monthGridCells(viewYear, viewMonth), [viewYear, viewMonth]);

  function formatShort(dateStr: string) {
    const [yy, mm, dd] = dateStr.split("-").map(Number);
    return new Date(yy, mm - 1, dd).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  }

  const label = from === to ? formatShort(from) : `${formatShort(from)} – ${formatShort(to)}`;

  return (
    <div ref={ref} className="relative w-full sm:w-80">
      <TriggerButton label={label} onClick={openPicker} />
      {open && (
        <PopoverShell title="Escolher período" onClose={() => setOpen(false)}>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {rangePresets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="min-h-8 rounded-full border border-blush-300 px-2.5 text-xs font-medium text-ink-700 hover:border-rose-400 hover:text-rose-700"
              >
                {p.label}
              </button>
            ))}
          </div>
          <MonthNav viewYear={viewYear} viewMonth={viewMonth} onPrev={() => shiftMonth(-1)} onNext={() => shiftMonth(1)} />
          <WeekdayRow />
          <div className="grid grid-cols-7 gap-1">
            {cells.map((date, i) => {
              if (!date) return <div key={`e-${i}`} />;
              const inRange = date >= draftFrom && date <= draftTo;
              const isEdge = date === draftFrom || date === draftTo;
              const isToday = date === toDateInputValue(new Date());
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => pickDay(date)}
                  className={`aspect-square text-sm font-medium transition-colors flex items-center justify-center
                    ${isEdge ? "bg-rose-600 text-white rounded-lg" : ""}
                    ${inRange && !isEdge ? "bg-blush-100 text-rose-800" : ""}
                    ${!inRange ? "hover:bg-blush-100 text-ink-900 rounded-lg" : ""}
                    ${!isEdge && isToday ? "ring-1 ring-inset ring-rose-300 rounded-lg" : ""}
                  `}
                >
                  {Number(date.split("-")[2])}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-xs text-ink-500">
              {pickingEnd ? "Escolha o dia final" : "Escolha o dia inicial"}
            </p>
            <button
              type="button"
              onClick={apply}
              className="min-h-9 rounded-full bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Aplicar
            </button>
          </div>
        </PopoverShell>
      )}
    </div>
  );
}
