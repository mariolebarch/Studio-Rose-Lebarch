import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { UserPlus, ShieldCheck, User, Info, ChevronDown, Pencil, X, Check, Copy, Trash2 } from "lucide-react";
import { useAppStore, type Professional } from "../../store/useAppStore";
import { formatPhoneBR, isValidPhoneBR } from "../../utils/phone";

const emptyForm = { name: "", email: "", whatsapp: "", infiniteTag: "", role: "staff" as "admin" | "staff" };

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

function InfiniteTagInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <span className="relative block">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500 text-sm">$</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="usuario-infinitepay"
        autoCapitalize="none"
        autoCorrect="off"
        className={`${inputClass} pl-7`}
      />
    </span>
  );
}

export function AdminProfessionals() {
  const professionals = useAppStore((s) => s.professionals);
  const addProfessional = useAppStore((s) => s.addProfessional);
  const updateProfessional = useAppStore((s) => s.updateProfessional);
  const removeProfessional = useAppStore((s) => s.removeProfessional);

  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState<{ name: string; password: string } | null>(null);
  const [loginWarning, setLoginWarning] = useState("");
  const [copied, setCopied] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const [adding, setAdding] = useState(false);
  const pageTopRef = useRef<HTMLDivElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", whatsapp: "", infiniteTag: "", role: "staff" as "admin" | "staff" });
  const [editError, setEditError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setGeneratedPassword(null);
    setLoginWarning("");
    if (form.name.trim().length < 2) {
      setError("Informe o nome da profissional.");
      return;
    }
    if (!form.email.includes("@")) {
      setError("Informe um e-mail válido.");
      return;
    }
    if (!isValidPhoneBR(form.whatsapp)) {
      setError("Informe um WhatsApp válido, com DDD.");
      return;
    }
    setSubmitting(true);
    const result = await addProfessional({
      name: form.name.trim(),
      email: form.email.trim(),
      role: form.role,
      whatsapp: form.whatsapp,
      infiniteTag: form.infiniteTag,
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível adicionar a profissional.");
      return;
    }
    if (result.temporaryPassword) {
      setGeneratedPassword({ name: form.name.trim(), password: result.temporaryPassword });
    } else if (result.loginWarning) {
      setLoginWarning(result.loginWarning);
    }
    closeAddForm();
    // A senha temporária aparece no topo: garante que ela fique visível no celular.
    pageTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closeAddForm() {
    setForm(emptyForm);
    setError("");
    setAdding(false);
  }

  function startEdit(p: Professional) {
    setEditingId(p.id);
    setEditForm({ name: p.name, whatsapp: formatPhoneBR(p.whatsapp), infiniteTag: p.infiniteTag ?? "", role: p.role });
    setEditError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError("");
  }

  async function handleSaveEdit(id: string) {
    setEditError("");
    if (editForm.name.trim().length < 2) {
      setEditError("Informe o nome da profissional.");
      return;
    }
    if (!isValidPhoneBR(editForm.whatsapp)) {
      setEditError("Informe um WhatsApp válido, com DDD.");
      return;
    }
    setEditSubmitting(true);
    const result = await updateProfessional(id, {
      name: editForm.name.trim(),
      whatsapp: editForm.whatsapp,
      infiniteTag: editForm.infiniteTag,
      role: editForm.role,
    });
    setEditSubmitting(false);
    if (!result.ok) {
      setEditError(result.error ?? "Não foi possível salvar as alterações.");
      return;
    }
    setEditingId(null);
  }

  async function handleDelete(p: Professional) {
    if (
      !window.confirm(
        `Tem certeza que deseja excluir ${p.name}? Os serviços, horários e bloqueios dela também serão apagados. Isso não pode ser desfeito.`
      )
    )
      return;
    setDeleteError("");
    setDeletingId(p.id);
    const result = await removeProfessional(p.id);
    setDeletingId(null);
    if (!result.ok) {
      setDeleteError(result.error ?? "Não foi possível excluir a profissional.");
    }
  }

  function copyPassword() {
    if (!generatedPassword) return;
    navigator.clipboard?.writeText(generatedPassword.password).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div ref={pageTopRef} className="space-y-4 scroll-mt-24">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Profissionais</h1>
          <p className="text-sm text-ink-500">Equipe do studio e acessos ao painel.</p>
        </div>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={`${primaryButton} shrink-0`}>
            <UserPlus className="h-4 w-4" /> Adicionar profissional
          </button>
        )}
      </div>

      {generatedPassword && (
        <div className="bg-blush-50 border border-rose-500 rounded-2xl p-4 sm:p-5">
          <p className="text-sm font-semibold text-rose-800">
            {generatedPassword.name} foi cadastrada e o login já foi criado!
          </p>
          <p className="mt-1 text-xs text-ink-700 leading-relaxed">
            Envie esta senha temporária para ela por WhatsApp. Ela poderá entrar em <strong>/login</strong>{" "}
            com o e-mail cadastrado e essa senha, e trocá-la depois se quiser.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <code className="flex-1 min-w-0 min-h-10 flex items-center bg-white rounded-lg border border-blush-300 px-3 text-base font-mono text-ink-900 break-all select-all">
              {generatedPassword.password}
            </code>
            <button type="button" onClick={copyPassword} className={secondaryButton}>
              <Copy className="h-4 w-4" /> {copied ? "Copiado!" : "Copiar"}
            </button>
          </div>
        </div>
      )}

      {loginWarning && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-800 leading-relaxed">
          <p className="text-sm font-semibold mb-1">
            Profissional cadastrada, mas o login não foi criado automaticamente
          </p>
          <p>{loginWarning}</p>
        </div>
      )}

      {adding && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-rose-500 p-4 sm:p-5 shadow-soft space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg text-rose-800">Adicionar profissional</h2>
            <button
              type="button"
              onClick={closeAddForm}
              className="h-10 w-10 -mr-2 inline-flex items-center justify-center rounded-lg text-ink-500 hover:text-rose-600 hover:bg-blush-50"
              aria-label="Fechar formulário"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Nome">
              <input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="E-mail de login">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="nome@email.com"
                className={inputClass}
              />
            </Field>
            <Field label="WhatsApp">
              <input
                value={form.whatsapp}
                onChange={(e) => setForm((f) => ({ ...f, whatsapp: formatPhoneBR(e.target.value) }))}
                placeholder="(31) 99509-3346"
                inputMode="numeric"
                className={inputClass}
              />
            </Field>
            <Field label="Papel">
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as "admin" | "staff" }))}
                className={inputClass}
              >
                <option value="staff">Profissional</option>
                <option value="admin">Administradora</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="InfiniteTag (opcional)">
                <InfiniteTagInput
                  value={form.infiniteTag}
                  onChange={(infiniteTag) => setForm((f) => ({ ...f, infiniteTag }))}
                />
              </Field>
              <p className="mt-1 text-xs text-ink-500">
                É o nome de usuário da profissional no app InfinitePay, sem o $. A profissional precisa ter o
                Checkout ativado no app.
              </p>
            </div>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex items-center gap-2">
            <button type="submit" disabled={submitting} className={primaryButton}>
              <UserPlus className="h-4 w-4" /> {submitting ? "Adicionando..." : "Adicionar"}
            </button>
            <button type="button" onClick={closeAddForm} disabled={submitting} className={secondaryButton}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {deleteError && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700">{deleteError}</div>
      )}

      <section>
        <h2 className="mb-1.5 px-1 flex items-center justify-between">
          <span className="font-body text-xs font-semibold uppercase tracking-wide text-ink-500">Equipe</span>
          <span className="font-body text-xs text-ink-500">
            {professionals.filter((p) => p.active).length} de {professionals.length} ativas
          </span>
        </h2>
        <div className="bg-white rounded-2xl border border-blush-200 shadow-soft divide-y divide-blush-100 overflow-hidden">
          {professionals.map((p) =>
            editingId === p.id ? (
              <div key={p.id} className="p-4 sm:p-5 bg-blush-50 space-y-3">
                <div>
                  <h3 className="font-display text-lg text-rose-800">Editar profissional</h3>
                  <p className="text-xs text-ink-500 truncate">{p.email}</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Field label="Nome">
                    <input
                      value={editForm.name}
                      onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="WhatsApp">
                    <input
                      value={editForm.whatsapp}
                      onChange={(e) => setEditForm((f) => ({ ...f, whatsapp: formatPhoneBR(e.target.value) }))}
                      placeholder="(31) 99509-3346"
                      inputMode="numeric"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="InfiniteTag">
                    <InfiniteTagInput
                      value={editForm.infiniteTag}
                      onChange={(infiniteTag) => setEditForm((f) => ({ ...f, infiniteTag }))}
                    />
                  </Field>
                  <Field label="Papel">
                    <select
                      value={editForm.role}
                      onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value as "admin" | "staff" }))}
                      className={inputClass}
                    >
                      <option value="staff">Profissional</option>
                      <option value="admin">Administradora</option>
                    </select>
                  </Field>
                </div>
                {editError && <p className="text-xs text-red-600">{editError}</p>}
                <div className="flex items-center gap-2">
                  <button onClick={() => handleSaveEdit(p.id)} disabled={editSubmitting} className={primaryButton}>
                    <Check className="h-4 w-4" /> {editSubmitting ? "Salvando..." : "Salvar"}
                  </button>
                  <button onClick={cancelEdit} className={`${secondaryButton} bg-white`}>
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div key={p.id} className="px-4 pt-3 pb-1.5 sm:py-3 sm:flex sm:items-center sm:gap-4">
                <div className={`flex items-start gap-3 min-w-0 sm:flex-1 ${p.active ? "" : "opacity-60"}`}>
                  <div className="h-9 w-9 rounded-full bg-blush-100 flex items-center justify-center text-rose-600 shrink-0">
                    {p.role === "admin" ? <ShieldCheck className="h-4 w-4" /> : <User className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 sm:justify-start">
                      <p className="min-w-0 text-sm font-semibold text-ink-900 truncate">{p.name}</p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          p.role === "admin" ? "bg-gold-300/30 text-gold-600" : "bg-blush-100 text-rose-700"
                        }`}
                      >
                        {p.role === "admin" ? "Administradora" : "Profissional"}
                      </span>
                    </div>
                    <p className="text-xs text-ink-500 truncate">{p.email}</p>
                    {(p.whatsapp || p.infiniteTag) && (
                      <p className="text-xs text-ink-500 break-words">
                        {p.whatsapp && formatPhoneBR(p.whatsapp)}
                        {p.whatsapp && p.infiniteTag && " · "}
                        {p.infiniteTag && `$${p.infiniteTag}`}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 pl-12 sm:pl-0 sm:shrink-0">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={p.active}
                      onChange={(active) => updateProfessional(p.id, { active })}
                      label={`${p.name} ativa`}
                    />
                    <span className="text-xs text-ink-500 sm:w-12">{p.active ? "Ativa" : "Inativa"}</span>
                  </div>
                  <div className="flex items-center gap-1 -mr-2">
                    <button
                      onClick={() => startEdit(p)}
                      className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-ink-500 hover:text-rose-600 hover:bg-blush-50"
                      aria-label={`Editar ${p.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(p)}
                      disabled={deletingId === p.id}
                      className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-ink-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                      aria-label={`Excluir ${p.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </section>

      <details className="group bg-white border border-blush-200 rounded-2xl">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-medium text-ink-700 [&::-webkit-details-marker]:hidden">
          <Info className="h-4 w-4 text-rose-600 shrink-0" />
          Como funciona o login da equipe
          <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-ink-500 transition-transform group-open:rotate-180" />
        </summary>
        <p className="px-4 pb-4 text-xs text-ink-700 leading-relaxed">
          Ao adicionar uma profissional, o sistema já cria o login dela e mostra uma senha temporária na
          tela — é só copiar e enviar por WhatsApp. Se por algum motivo isso falhar, você pode criar o
          login manualmente no{" "}
          <a
            href="https://supabase.com/dashboard"
            target="_blank"
            rel="noreferrer"
            className="text-rose-600 underline font-medium"
          >
            Supabase Studio
          </a>{" "}
          em <strong>Authentication → Users → Add user</strong>, usando o mesmo e-mail cadastrado aqui.
        </p>
      </details>
    </div>
  );
}
