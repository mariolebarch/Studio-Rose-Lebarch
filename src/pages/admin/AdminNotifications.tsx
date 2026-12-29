import { useEffect, useMemo, useState } from "react";
import { Bell, BellOff, CalendarPlus, CalendarX2, UserX, Check, CheckCheck } from "lucide-react";
import { useAppStore, type NotificationItem } from "../../store/useAppStore";

const typeMeta: Record<NotificationItem["type"], { label: string; icon: typeof Bell; badgeClass: string }> = {
  cancelamento: { label: "Cancelamento", icon: CalendarX2, badgeClass: "bg-amber-100 text-amber-700" },
  novo_agendamento: { label: "Novo agendamento", icon: CalendarPlus, badgeClass: "bg-green-100 text-green-700" },
  exclusao_solicitada: { label: "Exclusão de conta", icon: UserX, badgeClass: "bg-red-100 text-red-700" },
};

function NotificationIcon({ type }: { type: NotificationItem["type"] }) {
  const Icon = typeMeta[type].icon;
  return <Icon className="h-4 w-4" />;
}

export function AdminNotifications() {
  const notifications = useAppStore((s) => s.notifications);
  const fetchNotifications = useAppStore((s) => s.fetchNotifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const professionals = useAppStore((s) => s.professionals);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const sorted = useMemo(
    () => [...notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notifications]
  );
  const unreadCount = sorted.filter((n) => !n.readAt).length;
  const filtered = filter === "unread" ? sorted.filter((n) => !n.readAt) : sorted;

  function professionalName(id: string) {
    return professionals.find((p) => p.id === id)?.name;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Notificações</h1>
          <p className="text-sm text-ink-500">Cancelamentos e novos agendamentos feitos pelas clientes.</p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAllNotificationsRead()}
            className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 min-h-10 rounded-full border border-blush-300 bg-white hover:border-rose-500 text-ink-700 text-sm font-medium px-4 py-2 transition-colors"
          >
            <CheckCheck className="h-4 w-4" /> Marcar todas como lidas
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-blush-100 p-1 sm:max-w-xs" role="group" aria-label="Filtrar notificações">
        <button
          type="button"
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
          className={`min-h-10 rounded-lg px-1 text-xs font-semibold transition-colors ${
            filter === "all" ? "bg-white text-rose-700 shadow-sm" : "text-ink-500"
          }`}
        >
          Todas
        </button>
        <button
          type="button"
          aria-pressed={filter === "unread"}
          onClick={() => setFilter("unread")}
          className={`min-h-10 rounded-lg px-1 text-xs font-semibold transition-colors ${
            filter === "unread" ? "bg-white text-rose-700 shadow-sm" : "text-ink-500"
          }`}
        >
          Não lidas {unreadCount > 0 && `(${unreadCount})`}
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-blush-200 shadow-soft overflow-hidden divide-y divide-blush-100">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <BellOff className="h-6 w-6 text-blush-400" />
            <p className="text-sm text-ink-500">
              {filter === "unread" ? "Nenhuma notificação não lida." : "Nenhuma notificação ainda."}
            </p>
          </div>
        ) : (
          filtered.map((n) => {
            const meta = typeMeta[n.type];
            const name = isAdmin ? professionalName(n.professionalId) : undefined;
            return (
              <div
                key={n.id}
                className={`flex items-start gap-3 px-4 py-3 ${n.readAt ? "" : "bg-blush-50"}`}
              >
                <span className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${meta.badgeClass}`}>
                  <NotificationIcon type={n.type} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">{meta.label}</span>
                    {name && <span className="text-xs text-ink-500">· {name}</span>}
                    {!n.readAt && <span className="h-1.5 w-1.5 rounded-full bg-rose-600" aria-hidden />}
                  </div>
                  <p className="text-sm text-ink-900 break-words">{n.message}</p>
                  <p className="text-xs text-ink-500 mt-0.5">
                    {new Date(n.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                  </p>
                </div>
                {!n.readAt && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    aria-label="Marcar como lida"
                    title="Marcar como lida"
                    className="shrink-0 h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-500 hover:text-rose-600 hover:bg-blush-100"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
