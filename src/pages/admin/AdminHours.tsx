import { useState } from "react";
import { useAppStore } from "../../store/useAppStore";
import { weekdayNames, weekdayShort, defaultBusinessHours, type DayHours, type Weekday } from "../../data/business";

const order: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

// text-base no celular evita o zoom automático do iPhone ao focar o campo.
const fieldClass =
  "min-w-0 h-10 rounded-lg border border-blush-300 bg-white text-base sm:text-sm text-ink-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20";

const selectClass = `${fieldClass} w-full sm:w-56 px-3 font-medium`;
// appearance-none: sem isso, campos de hora estouram a largura no iPhone.
const timeClass = `${fieldClass} flex-1 sm:flex-none sm:w-28 appearance-none px-1 text-center tabular-nums`;

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="relative inline-flex h-10 shrink-0 items-center cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-6 w-10 rounded-full bg-ink-500/25 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform after:content-[''] peer-checked:bg-rose-600 peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-rose-500/40"
      />
    </label>
  );
}

export function AdminHours() {
  const businessHoursByProfessional = useAppStore((s) => s.businessHoursByProfessional);
  const professionals = useAppStore((s) => s.professionals);
  const currentProfessional = useAppStore((s) => s.currentProfessional);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const updateBusinessHours = useAppStore((s) => s.updateBusinessHours);

  const [scopeProfessionalId, setScopeProfessionalId] = useState(currentProfessional?.id ?? "");
  const [error, setError] = useState("");
  const businessHours = businessHoursByProfessional[scopeProfessionalId] ?? defaultBusinessHours;

  async function handleChange(day: Weekday, hours: DayHours) {
    setError("");
    const result = await updateBusinessHours(scopeProfessionalId, day, hours);
    if (!result.ok) setError("Não foi possível salvar o horário. Tente novamente.");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Horário de funcionamento</h1>
          <p className="text-sm text-ink-500">A agenda online é gerada com base nestes horários.</p>
        </div>
        {isAdmin && (
          <select
            aria-label="Profissional"
            value={scopeProfessionalId}
            onChange={(e) => setScopeProfessionalId(e.target.value)}
            className={selectClass}
          >
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <p className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-2.5">{error}</p>
      )}

      <section>
        <h2 className="mb-1.5 px-1 flex items-center justify-between">
          <span className="font-body text-xs font-semibold uppercase tracking-wide text-ink-500">Semana</span>
          <span className="font-body text-xs text-ink-500">
            {order.filter((day) => businessHours[day].open).length} de 7 dias abertos
          </span>
        </h2>
        {/* Um dia por linha: a semana inteira cabe na tela do celular. */}
        <div className="bg-white rounded-2xl border border-blush-200 shadow-soft divide-y divide-blush-100 overflow-hidden">
          {order.map((day) => {
            const h = businessHours[day];
            return (
              <div
                key={day}
                className={`flex items-center gap-2.5 sm:gap-4 px-4 py-1.5 min-h-13 ${h.open ? "" : "bg-blush-50"}`}
              >
                <Switch
                  checked={h.open}
                  onChange={(open) => handleChange(day, { ...h, open })}
                  label={`Atender em ${weekdayNames[day]}`}
                />
                <span className={`w-8 sm:w-32 shrink-0 text-sm font-medium ${h.open ? "text-ink-900" : "text-ink-500"}`}>
                  <span className="sm:hidden">{weekdayShort[day]}</span>
                  <span className="hidden sm:inline">{weekdayNames[day]}</span>
                </span>

                {h.open ? (
                  <div className="flex flex-1 min-w-0 items-center gap-1.5 sm:gap-2">
                    <input
                      type="time"
                      aria-label={`Início em ${weekdayNames[day]}`}
                      value={h.start}
                      onChange={(e) => handleChange(day, { ...h, start: e.target.value })}
                      className={timeClass}
                    />
                    <span className="text-ink-500 text-xs shrink-0">às</span>
                    <input
                      type="time"
                      aria-label={`Fim em ${weekdayNames[day]}`}
                      value={h.end}
                      onChange={(e) => handleChange(day, { ...h, end: e.target.value })}
                      className={timeClass}
                    />
                  </div>
                ) : (
                  <span className="rounded-full bg-ink-500/10 px-2 py-0.5 text-[11px] font-medium text-ink-500">
                    Fechado
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 px-1 text-xs text-ink-500">Cada alteração é salva na hora.</p>
      </section>
    </div>
  );
}
