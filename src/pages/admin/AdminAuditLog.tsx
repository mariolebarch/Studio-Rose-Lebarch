import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Download } from "lucide-react";
import { useAppStore, type AuditLogEntry } from "../../store/useAppStore";

const actionLabels: Record<AuditLogEntry["action"], string> = {
  insert: "Criou",
  update: "Alterou",
  delete: "Excluiu",
};

const entityLabels: Record<string, string> = {
  appointments: "agendamento",
  professionals: "profissional",
};

const fieldLabels: Record<string, string> = {
  status: "Status",
  professional_id: "Profissional",
  service_ids: "Procedimentos",
  date: "Data",
  start_time: "Horário de início",
  end_time: "Horário de fim",
  client_name: "Nome da cliente",
  client_phone: "WhatsApp da cliente",
  client_id: "Cliente",
  notes: "Observações",
  name: "Nome",
  email: "E-mail",
  role: "Papel",
  active: "Ativa",
  whatsapp: "WhatsApp",
  infinite_tag: "InfiniteTag",
};

function fieldLabel(key: string) {
  return fieldLabels[key] ?? key;
}

function formatValue(value: unknown) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "sim" : "não";
  if (Array.isArray(value)) return value.length > 0 ? value.join(", ") : "—";
  return String(value);
}

function summarize(entry: AuditLogEntry) {
  if (entry.action === "update" && entry.changes) {
    return Object.entries(entry.changes)
      .filter(([key]) => key !== "created_at")
      .map(([key, diff]) => {
        const d = diff as { de?: unknown; para?: unknown };
        return `${fieldLabel(key)}: ${formatValue(d?.de)} → ${formatValue(d?.para)}`;
      });
  }
  if (entry.changes) {
    const changes = entry.changes as Record<string, unknown>;
    const name = changes.client_name ?? changes.name;
    return name ? [`${String(name)}`] : [];
  }
  return [];
}

function csvField(value: string) {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

function exportCsv(entries: AuditLogEntry[]) {
  const header = ["Data/hora", "Quem", "Ação", "Tipo", "Resumo"];
  const rows = entries.map((entry) => [
    new Date(entry.createdAt).toLocaleString("pt-BR"),
    entry.actorEmail ?? "Sistema",
    actionLabels[entry.action],
    entityLabels[entry.entityType] ?? entry.entityType,
    summarize(entry).join(" / "),
  ]);
  // O Excel em português usa ponto e vírgula como separador de colunas no
  // CSV (a vírgula é o separador decimal) — usar vírgula faz tudo cair
  // numa coluna só.
  const csv = [header, ...rows].map((row) => row.map(csvField).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

const filterOptions = [
  { value: "all", label: "Tudo" },
  { value: "appointments", label: "Agendamentos" },
  { value: "professionals", label: "Profissionais" },
] as const;

const actionBadgeClass: Record<AuditLogEntry["action"], string> = {
  insert: "bg-green-100 text-green-700",
  update: "bg-amber-100 text-amber-800",
  delete: "bg-red-100 text-red-700",
};

function ActionBadge({ action }: { action: AuditLogEntry["action"] }) {
  return (
    <span className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${actionBadgeClass[action]}`}>
      {actionLabels[action]}
    </span>
  );
}

function ChangeList({ entry }: { entry: AuditLogEntry }) {
  const lines = summarize(entry);
  if (lines.length === 0) return null;
  return (
    <ul className="space-y-0.5 text-xs text-ink-700">
      {lines.map((line, i) => (
        <li key={i} className="[overflow-wrap:anywhere]">{line}</li>
      ))}
    </ul>
  );
}

export function AdminAuditLog() {
  const auditLog = useAppStore((s) => s.auditLog);
  const fetchAuditLog = useAppStore((s) => s.fetchAuditLog);
  const [filter, setFilter] = useState<"all" | "appointments" | "professionals">("all");

  useEffect(() => {
    fetchAuditLog();
  }, [fetchAuditLog]);

  const filtered = useMemo(
    () => (filter === "all" ? auditLog : auditLog.filter((e) => e.entityType === filter)),
    [auditLog, filter]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Auditoria</h1>
          <p className="text-sm text-ink-500">Quem alterou o quê e quando.</p>
        </div>
        <button
          onClick={() => exportCsv(filtered)}
          disabled={filtered.length === 0}
          className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 min-h-10 rounded-full border border-blush-300 bg-white hover:border-rose-500 disabled:opacity-50 text-ink-700 text-sm font-medium px-4 py-2 transition-colors"
        >
          <Download className="h-4 w-4" /> Exportar CSV
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-blush-100 p-1 sm:max-w-md" role="group" aria-label="Filtrar registros">
        {filterOptions.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={filter === o.value}
            onClick={() => setFilter(o.value)}
            className={`min-h-10 rounded-lg px-1 text-xs font-semibold transition-colors ${
              filter === o.value ? "bg-white text-rose-700 shadow-sm" : "text-ink-500"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-blush-200 shadow-soft overflow-hidden">
        {filtered.length === 0 ? (
          <p className="text-sm text-ink-500 p-6 text-center">Nenhum registro encontrado.</p>
        ) : (
          <>
            {/* Celular: lista de cartões, sem rolagem lateral */}
            <div className="sm:hidden divide-y divide-blush-100">
              {filtered.map((entry) => (
                <div key={entry.id} className="px-4 py-2.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <ActionBadge action={entry.action} />
                    <span className="min-w-0 truncate text-sm font-medium text-ink-900">
                      {entityLabels[entry.entityType] ?? entry.entityType}
                    </span>
                    <span className="ml-auto shrink-0 text-xs text-ink-500 tabular-nums">
                      {new Date(entry.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    </span>
                  </div>
                  <ChangeList entry={entry} />
                  <p className="text-xs text-ink-500 truncate">por {entry.actorEmail ?? "Sistema"}</p>
                </div>
              ))}
            </div>

            {/* Tablet/desktop: tabela completa */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-blush-50 text-ink-500 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="text-left font-semibold px-4 py-2.5">Data/hora</th>
                    <th className="text-left font-semibold px-4 py-2.5">Ação</th>
                    <th className="text-left font-semibold px-4 py-2.5">Detalhes</th>
                    <th className="text-left font-semibold px-4 py-2.5">Quem</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((entry) => (
                    <tr key={entry.id} className="border-t border-blush-100 align-top">
                      <td className="px-4 py-2.5 text-xs text-ink-500 whitespace-nowrap tabular-nums">
                        {new Date(entry.createdAt).toLocaleString("pt-BR")}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-ink-900">
                        <ActionBadge action={entry.action} /> {entityLabels[entry.entityType] ?? entry.entityType}
                      </td>
                      <td className="px-4 py-2.5">
                        <ChangeList entry={entry} />
                      </td>
                      <td className="px-4 py-2.5 text-xs text-ink-700">{entry.actorEmail ?? "Sistema"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <p className="px-1 text-xs text-ink-500 flex items-center gap-1.5">
        <ClipboardList className="h-3.5 w-3.5 shrink-0" /> Mostrando os 200 registros mais recentes.
      </p>
    </div>
  );
}
