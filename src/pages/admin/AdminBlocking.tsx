import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Ban, ChevronDown, Clock3, Trash2, CalendarOff } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { formatDateBR, toDateInputValue } from "../../utils/slots";
import { BlockRangeCalendar } from "../../components/admin/BlockRangeCalendar";

// text-base no celular evita o zoom automático do iPhone ao focar o campo.
const inputClass =
  "w-full min-w-0 h-10 rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 placeholder:text-ink-500/60 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20";

// appearance-none: sem isso, campos de data/hora estouram a largura no iPhone.
const dateTimeClass = `${inputClass} appearance-none`;

const primaryButton =
  "inline-flex w-full sm:w-auto items-center justify-center gap-2 min-h-10 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2 transition-colors";

function Field({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="block text-xs font-medium text-ink-500 mb-1">{label}</span>
      {children}
    </label>
  );
}

interface BlockItem {
  id: string;
  date: string;
  title: string;
  reason?: string;
}

function BlockRow({ item, onRemove }: { item: BlockItem; onRemove: (id: string) => void }) {
  return (
    <li className="flex items-center justify-between gap-2 py-1">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink-900 tabular-nums">{item.title}</p>
        {item.reason && <p className="text-xs text-ink-500 break-words">{item.reason}</p>}
      </div>
      <button
        onClick={() => onRemove(item.id)}
        className="h-10 w-10 -mr-2 shrink-0 inline-flex items-center justify-center rounded-lg text-ink-500 hover:text-red-600 hover:bg-red-50"
        aria-label={`Remover bloqueio de ${item.title}`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}

/** Bloqueios de hoje em diante sempre visíveis; os que já passaram ficam recolhidos. */
function BlockList({
  items,
  today,
  emptyText,
  onRemove,
}: {
  items: BlockItem[];
  today: string;
  emptyText: string;
  onRemove: (id: string) => void;
}) {
  const upcoming = items.filter((i) => i.date >= today);
  const past = items.filter((i) => i.date < today);
  return (
    <div className="mt-4 border-t border-blush-200 pt-3">
      <h3 className="flex items-center justify-between">
        <span className="font-body text-xs font-semibold uppercase tracking-wide text-ink-500">Bloqueios ativos</span>
        <span className="font-body text-xs text-ink-500">{upcoming.length}</span>
      </h3>
      {upcoming.length === 0 ? (
        <p className="py-2 text-xs text-ink-500">{emptyText}</p>
      ) : (
        <ul className="mt-1 divide-y divide-blush-100">
          {upcoming.map((i) => (
            <BlockRow key={i.id} item={i} onRemove={onRemove} />
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <details className="group">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-ink-500 [&::-webkit-details-marker]:hidden">
            <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            Anteriores ({past.length})
          </summary>
          <ul className="divide-y divide-blush-100 opacity-70">
            {past.map((i) => (
              <BlockRow key={i.id} item={i} onRemove={onRemove} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function AdminBlocking() {
  const blockedDates = useAppStore((s) => s.blockedDates);
  const blockedRanges = useAppStore((s) => s.blockedRanges);
  const professionals = useAppStore((s) => s.professionals);
  const currentProfessional = useAppStore((s) => s.currentProfessional);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const addBlockedDate = useAppStore((s) => s.addBlockedDate);
  const removeBlockedDate = useAppStore((s) => s.removeBlockedDate);
  const addBlockedRange = useAppStore((s) => s.addBlockedRange);
  const removeBlockedRange = useAppStore((s) => s.removeBlockedRange);

  const [scopeProfessionalId, setScopeProfessionalId] = useState(currentProfessional?.id ?? "");

  // No celular só um dos dois cartões aparece por vez; no desktop, os dois lado a lado.
  const [mobileTab, setMobileTab] = useState<"day" | "range">("day");

  const today = toDateInputValue(new Date());

  const [selectedDays, setSelectedDays] = useState<Set<string>>(new Set());
  const [dateReason, setDateReason] = useState("");
  const [dateError, setDateError] = useState("");
  const [blockingDays, setBlockingDays] = useState(false);

  const [rangeDate, setRangeDate] = useState(today);
  const [rangeStart, setRangeStart] = useState("12:00");
  const [rangeEnd, setRangeEnd] = useState("13:00");
  const [rangeReason, setRangeReason] = useState("");
  const [rangeError, setRangeError] = useState("");
  const [removeError, setRemoveError] = useState("");

  async function handleRemoveDate(id: string) {
    setRemoveError("");
    const result = await removeBlockedDate(id);
    if (!result.ok) setRemoveError("Não foi possível remover o bloqueio. Tente novamente.");
  }

  async function handleRemoveRange(id: string) {
    setRemoveError("");
    const result = await removeBlockedRange(id);
    if (!result.ok) setRemoveError("Não foi possível remover o bloqueio. Tente novamente.");
  }

  const scopedDates = blockedDates.filter((b) => b.professionalId === scopeProfessionalId);
  const scopedRanges = blockedRanges.filter((r) => r.professionalId === scopeProfessionalId);
  const scopedBlockedSet = useMemo(() => new Set(scopedDates.map((b) => b.date)), [scopedDates]);

  function toggleDay(date: string) {
    setSelectedDays((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  const sortedSelectedDays = useMemo(() => [...selectedDays].sort(), [selectedDays]);

  async function handleBlockDate(e: FormEvent) {
    e.preventDefault();
    setDateError("");
    const datesToBlock = sortedSelectedDays.filter((d) => !scopedDates.some((b) => b.date === d));
    if (datesToBlock.length === 0) {
      setDateError("Selecione ao menos um dia no calendário.");
      return;
    }
    setBlockingDays(true);
    for (const d of datesToBlock) {
      const result = await addBlockedDate(scopeProfessionalId, d, dateReason.trim() || undefined);
      if (!result.ok) {
        setDateError(`Não foi possível bloquear ${formatDateBR(d)}. Tente novamente.`);
        setBlockingDays(false);
        return;
      }
    }
    setBlockingDays(false);
    setDateReason("");
    setSelectedDays(new Set());
  }

  async function handleBlockRange(e: FormEvent) {
    e.preventDefault();
    setRangeError("");
    if (rangeStart >= rangeEnd) {
      setRangeError("O horário final deve ser depois do inicial.");
      return;
    }
    const result = await addBlockedRange({
      professionalId: scopeProfessionalId,
      date: rangeDate,
      startTime: rangeStart,
      endTime: rangeEnd,
      reason: rangeReason.trim() || undefined,
    });
    if (!result.ok) {
      setRangeError("Não foi possível bloquear o horário. Tente novamente.");
      return;
    }
    setRangeReason("");
  }

  const sortedDates = [...scopedDates].sort((a, b) => a.date.localeCompare(b.date));
  const sortedRanges = [...scopedRanges].sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

  const tabs = [
    { id: "day" as const, label: "Dia inteiro", icon: CalendarOff },
    { id: "range" as const, label: "Horário", icon: Clock3 },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Bloqueios</h1>
          <p className="text-sm text-ink-500">Folgas, feriados e intervalos sem atendimento.</p>
        </div>
        {isAdmin && (
          <select
            aria-label="Profissional"
            value={scopeProfessionalId}
            onChange={(e) => setScopeProfessionalId(e.target.value)}
            className={`${inputClass} sm:w-56 font-medium`}
          >
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
      </div>

      {removeError && (
        <p className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-2.5">{removeError}</p>
      )}

      <div className="lg:hidden grid grid-cols-2 gap-1 rounded-xl bg-blush-100 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={mobileTab === t.id}
            onClick={() => setMobileTab(t.id)}
            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors ${
              mobileTab === t.id ? "bg-white text-rose-700 shadow-sm" : "text-ink-500"
            }`}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
        <section
          className={`${mobileTab === "day" ? "" : "hidden"} lg:block bg-white rounded-2xl border border-blush-200 p-4 sm:p-5 shadow-soft`}
        >
          <h2 className="font-display text-lg text-rose-800">Bloquear dia inteiro</h2>
          <p className="text-xs text-ink-500 mb-3">Toque em um ou mais dias e bloqueie todos de uma vez.</p>

          <form onSubmit={handleBlockDate} className="space-y-3">
            {/* Tira a moldura interna do calendário para os dias ficarem maiores e fáceis de tocar. */}
            <div className="mx-auto max-w-sm [&>div]:border-0 [&>div]:p-0">
              <BlockRangeCalendar
                blockedSet={scopedBlockedSet}
                selectedDays={selectedDays}
                onToggleDay={toggleDay}
              />
            </div>
            {sortedSelectedDays.length > 0 && (
              <p className="rounded-lg bg-blush-50 px-3 py-2 text-xs text-ink-700">
                Vai bloquear {sortedSelectedDays.length === 1 ? "o dia" : `${sortedSelectedDays.length} dias`}:{" "}
                <strong>{sortedSelectedDays.map((d) => formatDateBR(d)).join(", ")}</strong>
              </p>
            )}
            <Field label="Motivo (opcional)">
              <input
                value={dateReason}
                onChange={(e) => setDateReason(e.target.value)}
                placeholder="Ex.: Folga, feriado, viagem"
                className={inputClass}
              />
            </Field>
            {dateError && <p className="text-xs text-red-600">{dateError}</p>}
            <button
              type="submit"
              disabled={blockingDays || sortedSelectedDays.length === 0}
              className={primaryButton}
            >
              <Ban className="h-4 w-4" />{" "}
              {blockingDays
                ? "Bloqueando..."
                : sortedSelectedDays.length > 1
                  ? `Bloquear ${sortedSelectedDays.length} dias`
                  : "Bloquear dia"}
            </button>
          </form>

          <BlockList
            items={sortedDates.map((b) => ({ id: b.id, date: b.date, title: formatDateBR(b.date), reason: b.reason }))}
            today={today}
            emptyText="Nenhuma data bloqueada."
            onRemove={handleRemoveDate}
          />
        </section>

        <section
          className={`${mobileTab === "range" ? "" : "hidden"} lg:block bg-white rounded-2xl border border-blush-200 p-4 sm:p-5 shadow-soft`}
        >
          <h2 className="font-display text-lg text-rose-800">Bloquear um horário</h2>
          <p className="text-xs text-ink-500 mb-3">Para almoço, consultas e outros compromissos.</p>

          <form onSubmit={handleBlockRange} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data" className="col-span-2">
                <input
                  type="date"
                  required
                  min={today}
                  value={rangeDate}
                  onChange={(e) => setRangeDate(e.target.value)}
                  className={dateTimeClass}
                />
              </Field>
              <Field label="Das">
                <input
                  type="time"
                  required
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  className={dateTimeClass}
                />
              </Field>
              <Field label="Até">
                <input
                  type="time"
                  required
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className={dateTimeClass}
                />
              </Field>
            </div>
            <Field label="Motivo (opcional)">
              <input
                value={rangeReason}
                onChange={(e) => setRangeReason(e.target.value)}
                placeholder="Ex.: Almoço, consulta médica"
                className={inputClass}
              />
            </Field>
            {rangeError && <p className="text-xs text-red-600">{rangeError}</p>}
            <button type="submit" className={primaryButton}>
              <Ban className="h-4 w-4" /> Bloquear horário
            </button>
          </form>

          <BlockList
            items={sortedRanges.map((r) => ({
              id: r.id,
              date: r.date,
              title: `${formatDateBR(r.date)} · ${r.startTime}–${r.endTime}`,
              reason: r.reason,
            }))}
            today={today}
            emptyText="Nenhum horário bloqueado."
            onRemove={handleRemoveRange}
          />
        </section>
      </div>
    </div>
  );
}
