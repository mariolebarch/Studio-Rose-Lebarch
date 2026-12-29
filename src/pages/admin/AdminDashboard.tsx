import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Ban, Users, Wallet, ChevronRight, ChevronDown } from "lucide-react";
import { useAppStore, type Appointment } from "../../store/useAppStore";
import { toDateInputValue, formatDateBR } from "../../utils/slots";

type RevenueMode = "dia" | "mes" | "periodo";

function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthBounds(monthValue: string) {
  const [y, m] = monthValue.split("-").map(Number);
  const from = `${monthValue}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const to = `${monthValue}-${String(lastDay).padStart(2, "0")}`;
  return { from, to };
}

function formatMoney(value: number) {
  return `R$ ${value.toFixed(2).replace(".", ",")}`;
}

function appointmentValue(a: Appointment, services: { id: string; price: number }[]) {
  return a.serviceIds.reduce((sum, id) => sum + (services.find((s) => s.id === id)?.price ?? 0), 0);
}

// O index.css aplica a fonte serifada a todo h2; o "!" devolve a fonte do corpo aos rótulos.
const sectionLabelClass = "font-body! text-xs font-semibold uppercase tracking-wide text-ink-500";

export function AdminDashboard() {
  const appointments = useAppStore((s) => s.appointments);
  const services = useAppStore((s) => s.services);
  const blockedDates = useAppStore((s) => s.blockedDates);
  const professionals = useAppStore((s) => s.professionals);
  const currentProfessional = useAppStore((s) => s.currentProfessional);
  const isAdmin = useAppStore((s) => s.isAdmin);

  const [filterProfessionalId, setFilterProfessionalId] = useState<string>("all");
  const activeFilter = isAdmin ? filterProfessionalId : currentProfessional?.id ?? "all";

  const [revenueMode, setRevenueMode] = useState<RevenueMode>("mes");
  const [revenueDay, setRevenueDay] = useState(toDateInputValue(new Date()));
  const [revenueMonth, setRevenueMonth] = useState(currentMonthValue());
  const [revenueFrom, setRevenueFrom] = useState(() => monthBounds(currentMonthValue()).from);
  const [revenueTo, setRevenueTo] = useState(() => monthBounds(currentMonthValue()).to);
  const [showRevenueByClient, setShowRevenueByClient] = useState(false);

  const scopedAppointments = useMemo(
    () => (activeFilter === "all" ? appointments : appointments.filter((a) => a.professionalId === activeFilter)),
    [appointments, activeFilter]
  );
  const scopedBlockedDates = useMemo(
    () => (activeFilter === "all" ? blockedDates : blockedDates.filter((b) => b.professionalId === activeFilter)),
    [blockedDates, activeFilter]
  );

  const todayStr = toDateInputValue(new Date());

  const todayAppointments = useMemo(
    () =>
      scopedAppointments
        .filter((a) => a.date === todayStr && a.status === "confirmado")
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [scopedAppointments, todayStr]
  );

  const upcoming = useMemo(
    () =>
      scopedAppointments
        .filter((a) => a.date >= todayStr && a.status === "confirmado")
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
        .slice(0, 8),
    [scopedAppointments, todayStr]
  );

  const weekRevenue = useMemo(() => {
    const now = new Date();
    const in7 = new Date(now);
    in7.setDate(now.getDate() + 7);
    const in7Str = toDateInputValue(in7);
    return scopedAppointments
      .filter((a) => a.status === "confirmado" && a.date >= todayStr && a.date <= in7Str)
      .reduce(
        (sum, a) =>
          sum + a.serviceIds.reduce((s2, id) => s2 + (services.find((s) => s.id === id)?.price ?? 0), 0),
        0
      );
  }, [scopedAppointments, services, todayStr]);

  const revenueRange = useMemo(() => {
    if (revenueMode === "dia") return { from: revenueDay, to: revenueDay };
    if (revenueMode === "mes") return monthBounds(revenueMonth);
    return revenueFrom <= revenueTo ? { from: revenueFrom, to: revenueTo } : { from: revenueTo, to: revenueFrom };
  }, [revenueMode, revenueDay, revenueMonth, revenueFrom, revenueTo]);

  const revenueAppointments = useMemo(
    () =>
      scopedAppointments.filter(
        (a) => a.status === "confirmado" && a.date >= revenueRange.from && a.date <= revenueRange.to
      ),
    [scopedAppointments, revenueRange]
  );

  const revenueTotal = useMemo(
    () => revenueAppointments.reduce((sum, a) => sum + appointmentValue(a, services), 0),
    [revenueAppointments, services]
  );

  const revenueByClient = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number }>();
    for (const a of revenueAppointments) {
      const key = a.clientPhone || a.clientName;
      const entry = map.get(key) ?? { name: a.clientName, total: 0, count: 0 };
      entry.total += appointmentValue(a, services);
      entry.count += 1;
      map.set(key, entry);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [revenueAppointments, services]);

  function serviceName(ids: string[]) {
    const names = ids.map((id) => services.find((s) => s.id === id)?.name).filter(Boolean) as string[];
    return names.length > 0 ? names.join(" + ") : "Procedimento removido";
  }

  function professionalName(id: string) {
    return professionals.find((p) => p.id === id)?.name ?? "";
  }

  const upcomingByDate = useMemo(() => {
    const groups = new Map<string, Appointment[]>();
    for (const a of upcoming) groups.set(a.date, [...(groups.get(a.date) ?? []), a]);
    return [...groups];
  }, [upcoming]);

  const stats = [
    { label: "Agendamentos hoje", value: todayAppointments.length, icon: CalendarDays },
    { label: "Previsto em 7 dias", value: `R$ ${weekRevenue.toFixed(2).replace(".", ",")}`, icon: Wallet },
    { label: "Clientes (total)", value: new Set(scopedAppointments.map((a) => a.clientPhone)).size, icon: Users },
    { label: "Bloqueios ativos", value: scopedBlockedDates.length, icon: Ban },
  ];

  function appointmentRow(a: Appointment) {
    return (
      <li key={a.id} className="flex items-center gap-3 py-2.5">
        <div className="w-12 shrink-0 tabular-nums">
          <p className="text-sm font-semibold text-rose-700 leading-tight">{a.startTime}</p>
          <p className="text-xs text-ink-500 leading-tight">{a.endTime}</p>
        </div>
        <div className="min-w-0 flex-1 border-l-2 border-blush-200 pl-3">
          <p className="text-sm font-semibold text-ink-900 truncate">{a.clientName}</p>
          <p className="text-xs text-ink-500">
            {serviceName(a.serviceIds)}
            {activeFilter === "all" && ` · ${professionalName(a.professionalId)}`}
          </p>
        </div>
      </li>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Olá, {currentProfessional?.name}</h1>
          <p className="text-sm text-ink-500 first-letter:uppercase">{formatDateBR(todayStr)}</p>
        </div>
        {isAdmin && (
          <select
            value={filterProfessionalId}
            onChange={(e) => setFilterProfessionalId(e.target.value)}
            aria-label="Filtrar por profissional"
            className="h-10 w-full sm:w-56 rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
          >
            <option value="all">Todas as profissionais</option>
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Números na fonte do corpo: a serifada usa algarismos antigos, ruins de comparar. */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0 bg-white rounded-2xl border border-blush-200 p-3 sm:p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-ink-500">{s.label}</p>
              <s.icon className="h-4 w-4 shrink-0 text-rose-600" />
            </div>
            <p className="mt-1 text-lg sm:text-xl font-semibold tabular-nums text-ink-900 break-words">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 lg:items-start gap-4">
        <section className="bg-white rounded-2xl border border-blush-200 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className={sectionLabelClass}>Hoje</h2>
            <Link
              to="/admin/agenda"
              className="-my-2 -mr-1 inline-flex items-center gap-0.5 min-h-10 px-1 text-sm font-semibold text-rose-600 hover:text-rose-700"
            >
              Ver agenda <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          {todayAppointments.length === 0 ? (
            <p className="mt-2 text-sm text-ink-500">Nenhum agendamento para hoje.</p>
          ) : (
            <ul className="mt-1.5 -mb-2.5 divide-y divide-blush-100">{todayAppointments.map(appointmentRow)}</ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-blush-200 p-4 sm:p-5 shadow-sm">
          <h2 className={sectionLabelClass}>Próximos agendamentos</h2>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-ink-500">Nenhum agendamento futuro.</p>
          ) : (
            <div className="mt-2.5 -mb-2.5 space-y-1">
              {upcomingByDate.map(([date, items]) => (
                <div key={date}>
                  <p className="rounded-lg bg-blush-50 px-2.5 py-1.5 text-xs font-medium text-ink-700 first-letter:uppercase">
                    {date === todayStr ? "Hoje" : formatDateBR(date)}
                  </p>
                  <ul className="divide-y divide-blush-100">{items.map(appointmentRow)}</ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="bg-white rounded-2xl border border-blush-200 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className={sectionLabelClass}>Faturamento por período</h2>
          <div className="flex items-center gap-2">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-blush-100 p-1" role="group" aria-label="Ver por">
              {([
                { value: "dia", label: "Dia" },
                { value: "mes", label: "Mês" },
                { value: "periodo", label: "Período" },
              ] as const).map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={revenueMode === o.value}
                  onClick={() => setRevenueMode(o.value)}
                  className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    revenueMode === o.value ? "bg-white text-rose-700 shadow-sm" : "text-ink-500"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3">
          {revenueMode === "dia" && (
            <input
              type="date"
              value={revenueDay}
              onChange={(e) => setRevenueDay(e.target.value)}
              className="h-10 w-full sm:w-48 rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
            />
          )}
          {revenueMode === "mes" && (
            <input
              type="month"
              value={revenueMonth}
              onChange={(e) => setRevenueMonth(e.target.value)}
              className="h-10 w-full sm:w-48 rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
            />
          )}
          {revenueMode === "periodo" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={revenueFrom}
                onChange={(e) => setRevenueFrom(e.target.value)}
                className="h-10 w-full rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
              />
              <span className="text-xs text-ink-500 shrink-0">até</span>
              <input
                type="date"
                value={revenueTo}
                onChange={(e) => setRevenueTo(e.target.value)}
                className="h-10 w-full rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
          )}
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-2xl font-semibold tabular-nums text-ink-900">{formatMoney(revenueTotal)}</p>
            <p className="text-xs text-ink-500">
              {revenueAppointments.length} {revenueAppointments.length === 1 ? "atendimento" : "atendimentos"} ·{" "}
              {revenueMode === "dia" ? formatDateBR(revenueRange.from) : `${formatDateBR(revenueRange.from)} – ${formatDateBR(revenueRange.to)}`}
            </p>
          </div>
          {revenueByClient.length > 0 && (
            <button
              type="button"
              onClick={() => setShowRevenueByClient((v) => !v)}
              className="inline-flex items-center gap-1 min-h-9 px-2 text-sm font-semibold text-rose-600 hover:text-rose-700"
            >
              Ver por cliente ({revenueByClient.length})
              <ChevronDown className={`h-4 w-4 transition-transform ${showRevenueByClient ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>

        {showRevenueByClient && revenueByClient.length > 0 && (
          <ul className="mt-3 max-h-56 overflow-y-auto divide-y divide-blush-100 border-t border-blush-100 -mx-4 sm:-mx-5 px-4 sm:px-5">
            {revenueByClient.map((c) => (
              <li key={c.name + c.total} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-900 truncate">{c.name}</p>
                  <p className="text-xs text-ink-500">{c.count} {c.count === 1 ? "atendimento" : "atendimentos"}</p>
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums text-ink-900">{formatMoney(c.total)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
