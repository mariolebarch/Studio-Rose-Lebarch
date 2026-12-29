import { useState, type FormEvent, type ReactNode } from "react";
import { Plus, Trash2, Pencil, X, Check } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { serviceCategories } from "../../data/services";

// text-base no celular evita o zoom automático do iPhone ao focar o campo.
const inputClass =
  "w-full min-w-0 h-10 rounded-lg border border-blush-300 bg-white px-3 text-base sm:text-sm text-ink-900 placeholder:text-ink-500/60 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20";

const primaryButton =
  "inline-flex w-full sm:w-auto items-center justify-center gap-2 min-h-10 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2 transition-colors";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 min-h-10 shrink-0 rounded-full border border-blush-300 hover:border-rose-500 disabled:opacity-60 text-ink-700 text-sm font-medium px-4 py-2 transition-colors";

function emptyForm(professionalId: string) {
  return {
    professionalId,
    categoryId: serviceCategories[0].id,
    name: "",
    description: "",
    durationMin: 30,
    price: 0,
  };
}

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

export function AdminServices() {
  const services = useAppStore((s) => s.services);
  const professionals = useAppStore((s) => s.professionals);
  const currentProfessional = useAppStore((s) => s.currentProfessional);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const addService = useAppStore((s) => s.addService);
  const updateService = useAppStore((s) => s.updateService);
  const removeService = useAppStore((s) => s.removeService);

  const [scopeProfessionalId, setScopeProfessionalId] = useState(currentProfessional?.id ?? "");
  const [form, setForm] = useState(() => emptyForm(scopeProfessionalId));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  const scopedServices = services.filter((s) => s.professionalId === scopeProfessionalId);

  async function handleToggleActive(id: string, active: boolean) {
    setError("");
    const result = await updateService(id, { active });
    if (!result.ok) setError("Não foi possível atualizar o procedimento. Tente novamente.");
  }

  async function handleRemove(id: string) {
    if (!confirm("Remover este procedimento?")) return;
    setError("");
    const result = await removeService(id);
    if (!result.ok) setError("Não foi possível remover o procedimento. Tente novamente.");
  }

  function changeScope(id: string) {
    setScopeProfessionalId(id);
    setEditingId(null);
    setCreating(false);
    setError("");
    setForm(emptyForm(id));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return;
    const result = editingId
      ? await updateService(editingId, form)
      : await addService({ ...form, professionalId: scopeProfessionalId, active: true });
    if (!result.ok) {
      setError("Não foi possível salvar o procedimento. Tente novamente.");
      return;
    }
    closeForm();
  }

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm(scopeProfessionalId));
    setError("");
    setCreating(true);
  }

  function startEdit(id: string) {
    const s = services.find((x) => x.id === id);
    if (!s) return;
    setForm({
      professionalId: s.professionalId,
      categoryId: s.categoryId,
      name: s.name,
      description: s.description,
      durationMin: s.durationMin,
      price: s.price,
    });
    setError("");
    setCreating(false);
    setEditingId(id);
  }

  function closeForm() {
    setEditingId(null);
    setCreating(false);
    setError("");
    setForm(emptyForm(scopeProfessionalId));
  }

  // O mesmo formulário abre no topo (novo) ou no lugar da própria linha (edição).
  const serviceForm = (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg text-rose-800">
          {editingId ? "Editar procedimento" : "Novo procedimento"}
        </h2>
        <button
          type="button"
          onClick={closeForm}
          className="h-10 w-10 -mr-2 inline-flex items-center justify-center rounded-lg text-ink-500 hover:text-rose-600 hover:bg-blush-50"
          aria-label="Fechar formulário"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nome" className="col-span-2 sm:col-span-1">
          <input
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className={inputClass}
          />
        </Field>
        <Field label="Categoria" className="col-span-2 sm:col-span-1">
          <select
            value={form.categoryId}
            onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
            className={inputClass}
          >
            {serviceCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Duração (min)">
          <input
            type="number"
            inputMode="numeric"
            min={5}
            step={5}
            required
            value={form.durationMin}
            onChange={(e) => setForm((f) => ({ ...f, durationMin: Number(e.target.value) }))}
            className={inputClass}
          />
        </Field>
        <Field label="Valor (R$)">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={0.5}
            required
            value={form.price}
            onChange={(e) => setForm((f) => ({ ...f, price: Number(e.target.value) }))}
            className={inputClass}
          />
        </Field>
        <Field label="Descrição" className="col-span-2">
          <input
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className={inputClass}
          />
        </Field>
      </div>
      <div className="flex items-center gap-2">
        <button type="submit" className={primaryButton}>
          {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {editingId ? "Salvar" : "Adicionar"}
        </button>
        <button type="button" onClick={closeForm} className={secondaryButton}>
          Cancelar
        </button>
      </div>
    </form>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl text-rose-900">Serviços</h1>
          <p className="text-sm text-ink-500">Procedimentos, duração e valores exibidos no site.</p>
        </div>
        {!creating && (
          <button type="button" onClick={startCreate} className={`${primaryButton} shrink-0`}>
            <Plus className="h-4 w-4" /> Novo procedimento
          </button>
        )}
      </div>

      {error && (
        <p className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-2.5">{error}</p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {isAdmin && (
          <select
            aria-label="Profissional"
            value={scopeProfessionalId}
            onChange={(e) => changeScope(e.target.value)}
            className={`${inputClass} sm:w-56 font-medium`}
          >
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
        <p className="text-xs text-ink-500">
          {scopedServices.length} {scopedServices.length === 1 ? "procedimento" : "procedimentos"} ·{" "}
          {scopedServices.filter((s) => s.active).length} no site
        </p>
      </div>

      {creating && (
        <div className="bg-white rounded-2xl border border-rose-500 p-4 sm:p-5 shadow-soft">{serviceForm}</div>
      )}

      {scopedServices.length === 0 && (
        <p className="bg-white rounded-2xl border border-blush-200 shadow-soft p-6 text-center text-sm text-ink-500">
          Nenhum procedimento cadastrado.
        </p>
      )}

      {serviceCategories.map((cat) => {
        const items = scopedServices.filter((s) => s.categoryId === cat.id);
        if (items.length === 0) return null;
        return (
          <section key={cat.id}>
            <h2 className="mb-1.5 px-1 flex items-center justify-between">
              <span className="font-body text-xs font-semibold uppercase tracking-wide text-ink-500">{cat.name}</span>
              <span className="font-body text-xs text-ink-500">{items.length}</span>
            </h2>
            <div className="bg-white rounded-2xl border border-blush-200 shadow-soft divide-y divide-blush-100 overflow-hidden">
              {items.map((s) =>
                editingId === s.id ? (
                  <div key={s.id} className="p-4 sm:p-5 bg-blush-50">{serviceForm}</div>
                ) : (
                  <div key={s.id} className="px-4 pt-2.5 pb-1 sm:py-1.5 sm:flex sm:items-center sm:gap-4">
                    <div
                      className={`flex items-baseline justify-between gap-3 sm:flex-1 sm:min-w-0 ${s.active ? "" : "opacity-60"}`}
                    >
                      <p className="min-w-0 text-sm font-semibold text-ink-900 break-words">{s.name}</p>
                      <p className="shrink-0 text-sm font-semibold text-ink-900 tabular-nums">
                        R$ {s.price.toFixed(2).replace(".", ",")}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="flex items-center gap-2 sm:w-32 sm:justify-end">
                        <span className="text-xs text-ink-500 tabular-nums">{s.durationMin} min</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            s.active ? "bg-green-100 text-green-700" : "bg-ink-500/10 text-ink-500"
                          }`}
                        >
                          {s.active ? "Ativo" : "Inativo"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 -mr-2">
                        <Switch
                          checked={s.active}
                          onChange={(active) => handleToggleActive(s.id, active)}
                          label={`${s.name} ativo`}
                        />
                        <button
                          onClick={() => startEdit(s.id)}
                          className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-ink-500 hover:text-rose-600 hover:bg-blush-50"
                          aria-label={`Editar ${s.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleRemove(s.id)}
                          className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-ink-500 hover:text-red-600 hover:bg-red-50"
                          aria-label={`Remover ${s.name}`}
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
        );
      })}
    </div>
  );
}
