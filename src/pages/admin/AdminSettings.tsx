import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { KeyRound, ShieldCheck, ShieldOff, Smartphone, type LucideIcon } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { supabase } from "../../lib/supabaseClient";

// text-base no celular evita o zoom automático do iPhone ao focar o campo.
const inputClass =
  "w-full min-w-0 h-10 rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 placeholder:text-ink-500/60 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20";

const primaryButton =
  "inline-flex w-full sm:w-auto items-center justify-center gap-2 min-h-10 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2 transition-colors";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 min-h-10 shrink-0 rounded-full border border-blush-300 hover:border-rose-500 disabled:opacity-60 text-ink-700 text-sm font-medium px-4 py-2 transition-colors";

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

        <TwoFactorSection />
      </div>
    </div>
  );
}

function TwoFactorSection() {
  const mfaEnrolled = useAppStore((s) => s.mfaEnrolled);
  const refreshMfaStatus = useAppStore((s) => s.refreshMfaStatus);
  const startMfaEnrollment = useAppStore((s) => s.startMfaEnrollment);
  const confirmMfaEnrollment = useAppStore((s) => s.confirmMfaEnrollment);
  const unenrollMfa = useAppStore((s) => s.unenrollMfa);

  const [enrolling, setEnrolling] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    refreshMfaStatus();
  }, [refreshMfaStatus]);

  async function handleStart() {
    setMessage(null);
    setLoading(true);
    const result = await startMfaEnrollment();
    setLoading(false);
    if (!result.ok || !result.qrCode || !result.factorId) {
      setMessage({ type: "error", text: result.error ?? "Não foi possível iniciar o cadastro do 2FA." });
      return;
    }
    setQrCode(result.qrCode);
    setSecret(result.secret ?? null);
    setFactorId(result.factorId);
    setEnrolling(true);
  }

  async function handleCancelEnroll() {
    if (factorId) {
      await supabase.auth.mfa.unenroll({ factorId });
    }
    setEnrolling(false);
    setQrCode(null);
    setSecret(null);
    setFactorId(null);
    setCode("");
    setMessage(null);
  }

  async function handleConfirm(e: FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setMessage(null);
    setLoading(true);
    const result = await confirmMfaEnrollment(factorId, code.trim());
    setLoading(false);
    if (result.ok) {
      setEnrolling(false);
      setQrCode(null);
      setSecret(null);
      setFactorId(null);
      setCode("");
      setMessage({ type: "success", text: "Verificação em duas etapas ativada com sucesso!" });
    } else {
      setMessage({ type: "error", text: result.error ?? "Código inválido." });
      setCode("");
    }
  }

  async function handleDisable() {
    const { data } = await supabase.auth.mfa.listFactors();
    const factor = data?.totp?.find((f) => f.status === "verified");
    if (!factor) return;
    setMessage(null);
    setLoading(true);
    const result = await unenrollMfa(factor.id);
    setLoading(false);
    setMessage(
      result.ok
        ? { type: "success", text: "Verificação em duas etapas desativada." }
        : { type: "error", text: result.error ?? "Não foi possível desativar." }
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-blush-200 p-4 sm:p-5 shadow-soft space-y-3">
      <CardTitle
        icon={ShieldCheck}
        title="Verificação em duas etapas"
        badge={
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              mfaEnrolled ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"
            }`}
          >
            {mfaEnrolled ? "Ativada" : "Desativada"}
          </span>
        }
      />

      {!enrolling && (
        <>
          <p className="text-xs text-ink-500 leading-relaxed">
            Além da senha, o login pede um código de 6 dígitos gerado por um aplicativo autenticador
            (Google Authenticator, Authy, etc.).
          </p>
          <StatusMessage message={message} />
          {mfaEnrolled ? (
            <button
              onClick={handleDisable}
              disabled={loading}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 min-h-10 rounded-full border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-60 text-sm font-semibold px-5 py-2 transition-colors"
            >
              <ShieldOff className="h-4 w-4" /> Desativar 2FA
            </button>
          ) : (
            <button onClick={handleStart} disabled={loading} className={primaryButton}>
              <Smartphone className="h-4 w-4" /> {loading ? "Preparando..." : "Ativar 2FA"}
            </button>
          )}
        </>
      )}

      {enrolling && qrCode && (
        <form onSubmit={handleConfirm} className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
            1. Cadastre no aplicativo autenticador
          </p>
          {/* No celular não dá para escanear a própria tela, então a chave vem antes do QR code. */}
          <div className="flex flex-col gap-3">
            {secret && (
              <div className="sm:order-2">
                <p className="text-xs text-ink-700 mb-1">
                  Está no celular? Toque na chave para selecionar, copie e cole no aplicativo:
                </p>
                <p className="rounded-lg border border-blush-300 bg-blush-50 px-3 py-2 font-mono text-sm text-ink-900 break-all select-all">
                  {secret}
                </p>
              </div>
            )}
            <div className="sm:order-1">
              <p className="text-xs text-ink-700 mb-1">Em outro aparelho? Escaneie o QR code:</p>
              <img
                src={qrCode}
                alt="QR code para configurar o 2FA"
                className="mx-auto h-40 w-40 rounded-lg border border-blush-200 bg-white"
              />
            </div>
          </div>
          <label className="block">
            <span className="block text-xs font-semibold uppercase tracking-wide text-ink-500 mb-1">
              2. Digite o código gerado
            </span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              autoFocus
              required
              className="w-full h-12 rounded-lg border border-blush-300 bg-white px-4 text-center text-lg tracking-[0.3em] font-mono focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
            />
          </label>
          <StatusMessage message={message} />
          <div className="flex items-center gap-2">
            <button type="submit" disabled={loading || code.length !== 6} className={primaryButton}>
              {loading ? "Confirmando..." : "Confirmar e ativar"}
            </button>
            <button type="button" onClick={handleCancelEnroll} disabled={loading} className={secondaryButton}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
