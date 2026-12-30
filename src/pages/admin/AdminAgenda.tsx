import { useEffect, useMemo, useState } from "react";
import {
  Trash2,
  XCircle,
  Phone,
  Plus,
  X,
  BellRing,
  Check,
  Pencil,
  ChevronLeft,
  ChevronRight,
  CalendarX2,
  Info,
} from "lucide-react";
import { useAppStore, type Appointment } from "../../store/useAppStore";
import { formatDateBR, toDateInputValue } from "../../utils/slots";
import { serviceCategories } from "../../data/services";
import { TimeSlotGrid } from "../../components/booking/TimeSlotGrid";
import { buildReminderMessage, whatsappLinkToPhone } from "../../utils/whatsapp";
import { DayPicker } from "../../components/admin/PeriodPicker";

// Texto de 16px no celular: abaixo disso o iPhone dá zoom na tela ao tocar no campo.
const controlClass =
  "h-11 sm:h-10 min-w-0 rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 " +
  "focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20";
const fieldClass = `${controlClass} block w-full appearance-none`;
const fieldLabelClass = "block text-xs font-medium text-ink-700 mb-1";
// O index.css aplica a fonte serifada a todo h2/h3; o "!" devolve a fonte do corpo aos rótulos.
const sectionLabelClass = "font-body! text-xs font-semibold uppercase tracking-wide text-ink-500";

function shiftDate(dateStr: string, days: number) {
  const [y, m, d] = (dateStr || toDateInputValue(new Date())).split("-").map(Number);
  return toDateInputValue(new Date(y, m - 1, d + days));
}

export function AdminAgenda() {
  const appointments = useAppStore((s) => s.appointments);
  const services = useAppStore((s) => s.services);
  const professionals = useAppStore((s) => s.professionals);
  const currentProfessional = useAppStore((s) => s.currentProfessional);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const cancelAppointment = useAppStore((s) => s.cancelAppointment);
  const deleteAppointment = useAppStore((s) => s.deleteAppointment);
  const addAppointment = useAppStore((s) => s.addAppointment);
  const updateAppointment = useAppStore((s) => s.updateAppointment);

  const [filterDate, setFilterDate] = useState(toDateInputValue(new Date()));
  const [showAll, setShowAll] = useState(false);
  const [filterProfessionalId, setFilterProfessionalId] = useState("all");

  const emptyManualForm = () => ({
    professionalId: isAdmin ? "" : currentProfessional?.id ?? "",
    serviceIds: [] as string[],
    date: toDateInputValue(new Date()),
    time: null as string | null,
    clientName: "",
    clientPhone: "",
    notes: "",
  });

  const [showManualForm, setShowManualForm] = useState(false);
  const [manualForm, setManualForm] = useState(emptyManualForm);
  const [manualError, setManualError] = useState("");
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [listError, setListError] = useState("");

  async function handleCancel(a: Appointment) {
    if (!confirm(`Cancelar o agendamento de ${a.clientName}?`)) return;
    setListError("");
    const result = await cancelAppointment(a.id);
    if (!result.ok) setListError("Não foi possível cancelar o agendamento. Tente novamente.");
  }

  async function handleDelete(a: Appointment) {
    if (!confirm("Excluir este agendamento definitivamente?")) return;
    setListError("");
    const result = await deleteAppointment(a.id);
    if (!result.ok) setListError("Não foi possível excluir o agendamento. Tente novamente.");
  }

  useEffect(() => {
    if (!isAdmin && currentProfessional) {
      setManualForm((f) => (f.professionalId ? f : { ...f, professionalId: currentProfessional.id }));
    }
  }, [isAdmin, currentProfessional]);

  // O formulário cobre a tela; trava a rolagem da lista que fica atrás dele.
  useEffect(() => {
    if (!showManualForm) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [showManualForm]);

  const list = useMemo(() => {
    let filtered = showAll ? appointments : appointments.filter((a) => a.date === filterDate);
    if (isAdmin && filterProfessionalId !== "all") {
      filtered = filtered.filter((a) => a.professionalId === filterProfessionalId);
    }
    return [...filtered].sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  }, [appointments, filterDate, showAll, isAdmin, filterProfessionalId]);

  const listByDate = useMemo(() => {
    const groups = new Map<string, Appointment[]>();
    for (const a of list) {
      const group = groups.get(a.date);
      if (group) group.push(a);
      else groups.set(a.date, [a]);
    }
    return [...groups];
  }, [list]);

  const todayStr = toDateInputValue(new Date());
  const confirmedCount = list.filter((a) => a.status === "confirmado").length;
  const cancelledCount = list.length - confirmedCount;

  function dateHeading(date: string) {
    return date === todayStr ? `Hoje, ${formatDateBR(date)}` : formatDateBR(date);
  }

  function statusBadge(status: Appointment["status"]) {
    return (
      <span
        className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
          status === "confirmado" ? "bg-green-100 text-green-700" : "bg-red-50 text-red-700"
        }`}
      >
        {status === "confirmado" ? "Confirmado" : "Cancelado"}
      </span>
    );
  }

  // "card": botões com texto, divididos na base do cartão (toque). "row": só ícones, na tabela.
  function appointmentActions(a: Appointment, variant: "card" | "row") {
    const isCard = variant === "card";
    const base = isCard
      ? "flex-auto h-11 inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors"
      : "h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-500 transition-colors";
    return (
      <div
        className={isCard ? "flex border-t border-blush-200 divide-x divide-blush-200" : "flex items-center justify-end"}
      >
        {a.status === "confirmado" && (
          <a
            href={whatsappLinkToPhone(
              a.clientPhone,
              buildReminderMessage({
                serviceNames: a.serviceIds.map((id) => services.find((s) => s.id === id)?.name).filter(Boolean) as string[],
                date: a.date,
                startTime: a.startTime,
                clientName: a.clientName,
              })
            )}
            target="_blank"
            rel="noreferrer"
            title="Enviar lembrete pelo WhatsApp"
            aria-label="Enviar lembrete pelo WhatsApp"
            className={`${base} ${isCard ? "text-green-700 active:bg-green-50" : "hover:text-green-700 hover:bg-green-50"}`}
          >
            <BellRing className="h-4 w-4 shrink-0" />
            {isCard && "Lembrete"}
          </a>
        )}
        <button
          onClick={() => openEditForm(a)}
          title="Editar"
          aria-label="Editar"
          className={`${base} ${isCard ? "text-ink-700 active:bg-blush-50" : "hover:text-rose-600 hover:bg-blush-50"}`}
        >
          <Pencil className="h-4 w-4 shrink-0" />
          {isCard && "Editar"}
        </button>
        {a.status === "confirmado" && (
          <button
            onClick={() => handleCancel(a)}
            title="Cancelar"
            aria-label="Cancelar"
            className={`${base} ${isCard ? "text-ink-700 active:bg-amber-50" : "hover:text-amber-600 hover:bg-amber-50"}`}
          >
            <XCircle className="h-4 w-4 shrink-0" />
            {isCard && "Cancelar"}
          </button>
        )}
        <button
          onClick={() => handleDelete(a)}
          title="Excluir"
          aria-label="Excluir"
          className={`${base} ${isCard ? "text-red-600 active:bg-red-50" : "hover:text-red-600 hover:bg-red-50"}`}
        >
          <Trash2 className="h-4 w-4 shrink-0" />
          {isCard && "Excluir"}
        </button>
      </div>
    );
  }

  function appointmentCard(a: Appointment) {
    const cancelled = a.status === "cancelado";
    return (
      <li key={a.id} className="flex flex-col bg-white rounded-2xl border border-blush-200 shadow-sm overflow-hidden">
        <div className="flex-1 flex gap-3 p-3">
          <div className="w-12 shrink-0 tabular-nums">
            <p className={`text-base font-semibold leading-tight ${cancelled ? "text-ink-500 line-through" : "text-rose-700"}`}>
              {a.startTime}
            </p>
            <p className="text-xs text-ink-500">{a.endTime}</p>
          </div>
          <div className="min-w-0 flex-1 border-l-2 border-blush-200 pl-3">
            <div className="flex items-start justify-between gap-2">
              <p className={`min-w-0 truncate text-sm font-semibold ${cancelled ? "text-ink-500" : "text-ink-900"}`}>
                {a.clientName}
              </p>
              {statusBadge(a.status)}
            </div>
            <p className="mt-0.5 text-sm leading-snug text-ink-700">{serviceNames(a.serviceIds)}</p>
            <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-ink-500">
              <a
                href={whatsappLinkToPhone(a.clientPhone)}
                target="_blank"
                rel="noreferrer"
                className="-mb-2 inline-flex items-center gap-1.5 min-h-10 hover:text-rose-600"
              >
                <Phone className="h-3.5 w-3.5" /> {a.clientPhone}
              </a>
              {isAdmin && <span>{professionalName(a.professionalId)}</span>}
            </div>
          </div>
        </div>
        {appointmentActions(a, "card")}
      </li>
    );
  }

  function serviceNames(ids: string[]) {
    const names = ids.map((id) => services.find((s) => s.id === id)?.name).filter(Boolean) as string[];
    return names.length > 0 ? names.join(" + ") : "Procedimento removido";
  }

  function professionalName(id: string) {
    return professionals.find((p) => p.id === id)?.name ?? "";
  }

  const manualProfessionalServices = useMemo(
    () => services.filter((s) => s.professionalId === manualForm.professionalId),
    [services, manualForm.professionalId]
  );
  const manualSelectedServices = useMemo(
    () => manualProfessionalServices.filter((s) => manualForm.serviceIds.includes(s.id)),
    [manualProfessionalServices, manualForm.serviceIds]
  );
  const manualTotalDuration = manualSelectedServices.reduce((sum, s) => sum + s.durationMin, 0);

  function toggleManualService(id: string) {
    setManualForm((f) => ({
      ...f,
      serviceIds: f.serviceIds.includes(id) ? f.serviceIds.filter((x) => x !== id) : [...f.serviceIds, id],
      // Ao editar, mantém o horário já marcado (ela digita um novo só se quiser);
      // ao criar um agendamento novo, limpa, já que a disponibilidade muda com a duração.
      time: editingId ? f.time : null,
    }));
  }

  function openManualForm() {
    setManualForm(emptyManualForm());
    setEditingId(null);
    setManualError("");
    setShowManualForm(true);
  }

  function openEditForm(a: Appointment) {
    setManualForm({
      professionalId: a.professionalId,
      serviceIds: a.serviceIds,
      date: a.date,
      time: a.startTime,
      clientName: a.clientName,
      clientPhone: a.clientPhone,
      notes: a.notes ?? "",
    });
    setEditingId(a.id);
    setManualError("");
    setShowManualForm(true);
  }

  function closeManualForm() {
    setShowManualForm(false);
    setEditingId(null);
    setManualForm(emptyManualForm());
  }

  async function handleManualSubmit() {
    setManualError("");
    if (!manualForm.professionalId) {
      setManualError("Selecione a profissional.");
      return;
    }
    if (manualForm.serviceIds.length === 0) {
      setManualError("Selecione ao menos um procedimento.");
      return;
    }
    if (!manualForm.time) {
      setManualError("Selecione um horário.");
      return;
    }
    if (manualForm.clientName.trim().length < 2 || manualForm.clientPhone.trim().length < 8) {
      setManualError("Informe o nome e o WhatsApp da cliente.");
      return;
    }

    const [h, m] = manualForm.time.split(":").map(Number);
    const totalStart = h * 60 + m;
    const totalEnd = totalStart + manualTotalDuration;
    const endTime = `${Math.floor(totalEnd / 60).toString().padStart(2, "0")}:${(totalEnd % 60).toString().padStart(2, "0")}`;

    const payload = {
      professionalId: manualForm.professionalId,
      serviceIds: manualForm.serviceIds,
      date: manualForm.date,
      startTime: manualForm.time,
      endTime,
      clientName: manualForm.clientName.trim(),
      clientPhone: manualForm.clientPhone.trim(),
      notes: manualForm.notes.trim() || undefined,
    };

    setManualSubmitting(true);
    const result = editingId ? await updateAppointment(editingId, payload) : await addAppointment(payload);
    setManualSubmitting(false);

    if (!result.ok) {
      setManualError(
        `Não foi possível ${editingId ? "salvar as alterações" : "criar o agendamento"}. Tente novamente.${
          result.error ? ` (detalhe técnico: ${result.error})` : ""
        }`
      );
      return;
    }
    closeManualForm();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Agenda</h1>
          <p className="text-sm text-ink-500">Gerencie os agendamentos das clientes.</p>
        </div>
        <button
          onClick={openManualForm}
          className="inline-flex items-center justify-center gap-2 h-11 sm:h-10 w-full sm:w-auto rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-5 transition-colors"
        >
          <Plus className="h-4 w-4" /> Novo agendamento
        </button>
      </div>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center bg-white rounded-2xl border border-blush-200 p-3 shadow-sm">
        <div className="flex gap-2 lg:w-80">
          <div
            className={`flex-1 min-w-0 flex rounded-lg border border-blush-300 focus-within:border-rose-500 ${
              showAll ? "opacity-40" : ""
            }`}
          >
            <button
              type="button"
              onClick={() => setFilterDate((d) => shiftDate(d, -1))}
              disabled={showAll}
              aria-label="Dia anterior"
              className="w-10 shrink-0 flex items-center justify-center rounded-l-lg text-ink-700 enabled:hover:bg-blush-50"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <DayPicker
              value={filterDate}
              onChange={setFilterDate}
              wrapperClassName="relative flex-1 min-w-0"
              renderTrigger={(open, label) => (
                <button
                  type="button"
                  onClick={open}
                  disabled={showAll}
                  aria-label="Escolher data"
                  className="h-10 w-full flex items-center justify-center px-1 text-center text-base sm:text-sm font-medium text-ink-900 disabled:opacity-40"
                >
                  {label}
                </button>
              )}
            />
            <button
              type="button"
              onClick={() => setFilterDate((d) => shiftDate(d, 1))}
              disabled={showAll}
              aria-label="Próximo dia"
              className="w-10 shrink-0 flex items-center justify-center rounded-r-lg text-ink-700 enabled:hover:bg-blush-50"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setFilterDate(todayStr)}
            disabled={showAll}
            className="shrink-0 rounded-lg border border-blush-300 px-3 text-sm font-medium text-rose-700 enabled:hover:bg-blush-50 disabled:opacity-40"
          >
            Hoje
          </button>
        </div>

        <div className="flex gap-2 lg:flex-1 lg:justify-end">
          <div
            role="group"
            aria-label="Período exibido"
            className={`flex rounded-lg bg-blush-100 p-0.5 lg:w-36 ${isAdmin ? "w-32 shrink-0" : "flex-1 lg:flex-none"}`}
          >
            {[
              { label: "Dia", value: false },
              { label: "Todos", value: true },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={showAll === option.value}
                onClick={() => setShowAll(option.value)}
                className={`flex-1 h-10 rounded-md text-sm font-medium transition-colors ${
                  showAll === option.value ? "bg-white text-rose-700 shadow-sm" : "text-ink-500"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {isAdmin && (
            <select
              value={filterProfessionalId}
              onChange={(e) => setFilterProfessionalId(e.target.value)}
              aria-label="Filtrar por profissional"
              className={`${controlClass} flex-1 lg:flex-none lg:w-52`}
            >
              <option value="all">Todas as agendas</option>
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <section className="space-y-2">
        {listError && (
          <p className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-2.5">{listError}</p>
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-1">
          <h2 className="font-body! text-sm font-semibold text-ink-900 first-letter:uppercase">
            {showAll ? "Todos os agendamentos" : filterDate ? dateHeading(filterDate) : "Selecione uma data"}
          </h2>
          {list.length > 0 && (
            <p className="text-xs text-ink-500">
              {confirmedCount} {confirmedCount === 1 ? "confirmado" : "confirmados"}
              {cancelledCount > 0 && ` · ${cancelledCount} ${cancelledCount === 1 ? "cancelado" : "cancelados"}`}
            </p>
          )}
        </div>

        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 bg-white rounded-2xl border border-blush-200 shadow-sm px-4 py-8 text-center">
            <CalendarX2 className="h-6 w-6 text-blush-400" />
            <p className="text-sm text-ink-500">Nenhum agendamento encontrado.</p>
          </div>
        ) : (
          <>
            {/* Celular/tablet: cartões agrupados por dia, sem rolagem lateral */}
            <div className="lg:hidden space-y-4">
              {listByDate.map(([date, items]) => (
                <div key={date}>
                  {showAll && (
                    <h3 className="font-body! mb-2 px-1 text-xs font-semibold text-ink-500 first-letter:uppercase">
                      {dateHeading(date)}
                    </h3>
                  )}
                  <ul className="grid sm:grid-cols-2 gap-3">{items.map(appointmentCard)}</ul>
                </div>
              ))}
            </div>

            {/* Desktop: tabela completa. A coluna de data só aparece em "Todos"; no dia, ela já está no título. */}
            <div className="hidden lg:block bg-white rounded-2xl border border-blush-200 shadow-sm overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-blush-50 text-ink-500 text-xs uppercase tracking-wide">
                  <tr>
                    {showAll && <th className="text-left font-semibold px-4 py-2.5">Data</th>}
                    <th className="text-left font-semibold px-4 py-2.5">Horário</th>
                    <th className="text-left font-semibold px-4 py-2.5">Cliente</th>
                    <th className="text-left font-semibold px-4 py-2.5">Procedimento</th>
                    {isAdmin && <th className="text-left font-semibold px-4 py-2.5">Profissional</th>}
                    <th className="text-left font-semibold px-4 py-2.5">Status</th>
                    <th className="text-right font-semibold px-4 py-2.5">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((a) => (
                    <tr key={a.id} className="border-t border-blush-100 hover:bg-blush-50/60">
                      {showAll && <td className="px-4 py-2 text-ink-700">{formatDateBR(a.date)}</td>}
                      <td className="px-4 py-2 whitespace-nowrap tabular-nums text-ink-500">
                        <span className="font-semibold text-ink-900">{a.startTime}</span> – {a.endTime}
                      </td>
                      <td className="px-4 py-2">
                        <p className="font-medium text-ink-900">{a.clientName}</p>
                        <a
                          href={whatsappLinkToPhone(a.clientPhone)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-ink-500 hover:text-rose-600"
                        >
                          <Phone className="h-3 w-3" /> {a.clientPhone}
                        </a>
                      </td>
                      <td className="px-4 py-2 text-ink-700">{serviceNames(a.serviceIds)}</td>
                      {isAdmin && <td className="px-4 py-2 text-ink-700">{professionalName(a.professionalId)}</td>}
                      <td className="px-4 py-2">{statusBadge(a.status)}</td>
                      <td className="px-4 py-2">{appointmentActions(a, "row")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Celular: tela cheia com ações fixas na base. Telas maiores: janela centralizada. */}
      {showManualForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="agenda-form-title"
          className="fixed inset-0 z-50 flex sm:items-center sm:justify-center sm:bg-black/50 sm:p-6"
        >
          <div className="flex flex-col w-full h-full sm:h-auto sm:max-h-full sm:max-w-2xl overflow-hidden bg-white sm:rounded-2xl sm:shadow-soft">
            <div className="shrink-0 bg-rose-900 text-cream-50" style={{ paddingTop: "env(safe-area-inset-top)" }}>
              <div className="h-12 pl-4 pr-1 sm:pl-5 flex items-center justify-between gap-3">
                <h2 id="agenda-form-title" className="font-display text-lg truncate">
                  {editingId ? "Editar agendamento" : "Novo agendamento"}
                </h2>
                <button
                  onClick={closeManualForm}
                  className="h-11 w-11 shrink-0 flex items-center justify-center rounded-lg hover:bg-rose-800"
                  aria-label="Fechar"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-5">
              <section className="space-y-3">
                <h3 className={sectionLabelClass}>Atendimento</h3>
                {isAdmin && (
                  <label className="block">
                    <span className={fieldLabelClass}>Profissional</span>
                    <select
                      value={manualForm.professionalId}
                      onChange={(e) =>
                        setManualForm((f) => ({
                          ...f,
                          professionalId: e.target.value,
                          serviceIds: [],
                          time: editingId ? f.time : null,
                        }))
                      }
                      className={`${controlClass} block w-full`}
                    >
                      <option value="">Selecione...</option>
                      {professionals.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                )}

                {manualForm.professionalId && (
                  <div>
                    <div className="flex items-baseline justify-between gap-3 mb-2">
                      <p className="text-xs font-medium text-ink-700">Procedimentos</p>
                      {manualSelectedServices.length > 0 && (
                        <p className="text-xs font-semibold text-rose-700">Duração total: {manualTotalDuration} min</p>
                      )}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {serviceCategories.map((cat) => {
                        const items = manualProfessionalServices.filter((s) => s.categoryId === cat.id && s.active);
                        if (items.length === 0) return null;
                        return (
                          <div key={cat.id}>
                            <p className="text-xs font-semibold text-rose-700 mb-1">{cat.name}</p>
                            <div className="space-y-1.5">
                              {items.map((s) => {
                                const active = manualForm.serviceIds.includes(s.id);
                                return (
                                  <button
                                    key={s.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => toggleManualService(s.id)}
                                    className={`w-full min-h-11 flex items-center gap-2.5 rounded-lg border px-3 py-1.5 text-left text-sm transition-colors ${
                                      active ? "border-rose-500 bg-blush-50" : "border-blush-200 hover:border-blush-400"
                                    }`}
                                  >
                                    <span
                                      className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                                        active ? "bg-rose-600 border-rose-600 text-white" : "border-blush-400"
                                      }`}
                                    >
                                      {active && <Check className="h-3 w-3" />}
                                    </span>
                                    <span className="min-w-0 text-ink-900 leading-snug">{s.name}</span>
                                    <span className="ml-auto text-xs text-ink-500 shrink-0">{s.durationMin} min</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              <section className="space-y-3 border-t border-blush-200 pt-4">
                <h3 className={sectionLabelClass}>Data e horário</h3>

                {!(manualForm.professionalId && manualSelectedServices.length > 0) && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-gold-400/50 bg-gold-400/10 px-3.5 py-3">
                    <Info className="h-4 w-4 text-gold-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-ink-800">
                      Escolha {manualForm.professionalId ? "pelo menos um procedimento" : "a profissional e pelo menos um procedimento"}{" "}
                      acima para liberar a escolha de horário.
                    </p>
                  </div>
                )}

                <label className="block">
                  <span className={fieldLabelClass}>Data</span>
                  <DayPicker
                    value={manualForm.date}
                    minDate={toDateInputValue(new Date())}
                    disabled={!(manualForm.professionalId && manualSelectedServices.length > 0)}
                    onChange={(date) =>
                      setManualForm((f) => ({ ...f, date, time: editingId ? f.time : null }))
                    }
                    wrapperClassName="relative"
                  />
                </label>

                {manualForm.professionalId && manualSelectedServices.length > 0 ? (
                  editingId ? (
                    <div>
                      <label className="block">
                        <span className={fieldLabelClass}>Horário de início</span>
                        <input
                          type="time"
                          value={manualForm.time ?? ""}
                          onChange={(e) => setManualForm((f) => ({ ...f, time: e.target.value }))}
                          className={fieldClass}
                        />
                      </label>
                      <p className="mt-1.5 text-xs text-ink-500">
                        Ao editar, o horário é digitado diretamente (a grade de horários livres não considera este
                        próprio agendamento como ocupado).
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-medium text-ink-700 mb-2">
                        Horário disponível em {formatDateBR(manualForm.date)}
                      </p>
                      <TimeSlotGrid
                        professionalId={manualForm.professionalId}
                        date={manualForm.date}
                        durationMin={manualTotalDuration}
                        selectedTime={manualForm.time}
                        onSelect={(t) => setManualForm((f) => ({ ...f, time: t }))}
                      />
                    </div>
                  )
                ) : null}
              </section>

              <section className="space-y-3 border-t border-blush-200 pt-4">
                <h3 className={sectionLabelClass}>Cliente</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className={fieldLabelClass}>Nome da cliente</span>
                    <input
                      value={manualForm.clientName}
                      onChange={(e) => setManualForm((f) => ({ ...f, clientName: e.target.value }))}
                      placeholder="Nome completo"
                      className={fieldClass}
                    />
                  </label>
                  <label className="block">
                    <span className={fieldLabelClass}>WhatsApp da cliente</span>
                    <input
                      inputMode="tel"
                      value={manualForm.clientPhone}
                      onChange={(e) => setManualForm((f) => ({ ...f, clientPhone: e.target.value }))}
                      placeholder="(11) 91234-5678"
                      className={fieldClass}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className={fieldLabelClass}>Observações (opcional)</span>
                    <input
                      value={manualForm.notes}
                      onChange={(e) => setManualForm((f) => ({ ...f, notes: e.target.value }))}
                      className={fieldClass}
                    />
                  </label>
                </div>
              </section>
            </div>

            <div
              className="shrink-0 border-t border-blush-200 bg-white"
              style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
            >
              <div className="px-4 sm:px-5 py-3 space-y-2">
                {manualError && (
                  <p role="alert" className="text-sm text-red-700">
                    {manualError}
                  </p>
                )}
                <div className="flex items-center gap-2 sm:justify-end">
                  <button
                    onClick={closeManualForm}
                    className="h-11 sm:h-10 px-4 rounded-full text-sm font-medium text-ink-700 hover:bg-blush-50"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleManualSubmit}
                    disabled={manualSubmitting}
                    className="flex-1 sm:flex-none h-11 sm:h-10 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold px-5 transition-colors"
                  >
                    {manualSubmitting ? "Salvando..." : editingId ? "Salvar alterações" : "Confirmar agendamento"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
