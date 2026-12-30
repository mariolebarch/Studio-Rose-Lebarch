import { useState, type FormEvent, type ReactNode } from "react";
import { KeyRound, type LucideIcon } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";

// text-base no celular evita o zoom automático do iPhone ao focar o campo.
const inputClass =
  "w-full min-w-0 h-10 rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 placeholder:text-ink-500/60 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20";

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

function CardTitle({ icon: Icon, title, badge }: { icon: LucideIcon; title: string; badge?: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-8 w-8 shrink-0 rounded-lg bg-blush-100 flex items-center justify-center text-rose-600">
        <Icon className="h-4 w-4" />
      </div>
      <h2 className="font-display text-lg leading-tight text-rose-800">{title}</h2>
      {badge && <div className="ml-auto shrink-0">{badge}</div>}
    </div>
  );
}

function StatusMessage({ message }: { message: { type: "error" | "success"; text: string } | null }) {
  if (!message) return null;
  return (
    <p
      role="status"
      className={`rounded-lg px-3 py-2 text-xs font-medium ${
        message.type === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"
      }`}
    >
      {message.text}
    </p>
  );
}

export function AdminSettings() {
  const changePassword = useAppStore((s) => s.changePassword);
  const [next, setNext] = useState("");
  const [confirmNext, setConfirmNext] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (next.length < 6) {
      setMessage({ type: "error", text: "A nova senha deve ter pelo menos 6 caracteres." });
      return;
    }
    if (next !== confirmNext) {
      setMessage({ type: "error", text: "A confirmação não coincide com a nova senha." });
      return;
    }
    setLoading(true);
    const result = await changePassword(next);
    setLoading(false);
    if (result.ok) {
      setMessage({ type: "success", text: "Senha alterada com sucesso!" });
      setNext("");
      setConfirmNext("");
    } else {
      setMessage({ type: "error", text: result.error ?? "Não foi possível alterar a senha." });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Configurações</h1>
          <p className="text-sm text-ink-500">Senha e segurança do seu acesso.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-blush-200 p-4 sm:p-5 shadow-soft space-y-3"
        >
          <CardTitle icon={KeyRound} title="Trocar senha" />

          <Field label="Nova senha (mínimo 6 caracteres)">
            <input
              type="password"
              required
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Confirmar nova senha">
            <input
              type="password"
              required
              value={confirmNext}
              onChange={(e) => setConfirmNext(e.target.value)}
              className={inputClass}
            />
          </Field>

          <StatusMessage message={message} />

          <button type="submit" disabled={loading} className={primaryButton}>
            {loading ? "Salvando..." : "Salvar nova senha"}
          </button>
        </form>
      </div>
    </div>
  );
}
