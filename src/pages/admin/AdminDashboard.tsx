import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Ban, Users, Wallet, ChevronRight } from "lucide-react";
import { useAppStore, type Appointment } from "../../store/useAppStore";
import { toDateInputValue, formatDateBR } from "../../utils/slots";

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
    </div>
  );
}
