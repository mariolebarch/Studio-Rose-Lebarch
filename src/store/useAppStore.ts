import { create } from "zustand";
import { supabase } from "../lib/supabaseClient";
import type { DayHours, Weekday } from "../data/business";
import { defaultBusinessHours } from "../data/business";
import type { Service } from "../data/services";

export interface Professional {
  id: string;
  email: string;
  name: string;
  whatsapp: string;
  infiniteTag: string | null;
  role: "admin" | "staff";
  active: boolean;
}

export interface Appointment {
  id: string;
  professionalId: string;
  serviceIds: string[];
  date: string; // yyyy-MM-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  clientName: string;
  clientPhone: string;
  notes?: string;
  createdAt: string;
  status: "confirmado" | "cancelado";
}

export interface BlockedDate {
  id: string;
  professionalId: string;
  date: string;
  reason?: string;
}

export interface BlockedRange {
  id: string;
  professionalId: string;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string | null;
  action: "insert" | "update" | "delete";
  entityType: string;
  entityId: string;
  changes: Record<string, unknown> | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  professionalId: string;
  type: "cancelamento" | "novo_agendamento" | "exclusao_solicitada";
  message: string;
  appointmentId: string | null;
  clientId: string | null;
  createdAt: string;
  readAt: string | null;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AppState {
  professionals: Professional[];
  currentProfessional: Professional | null;
  isAdmin: boolean;

  services: Service[];
  businessHoursByProfessional: Record<string, Record<Weekday, DayHours>>;
  blockedDates: BlockedDate[];
  blockedRanges: BlockedRange[];
  appointments: Appointment[]; // populada apenas quando autenticada (respeitando RLS por profissional)
  auditLog: AuditLogEntry[]; // só a administradora consegue ler (RLS)
  notifications: NotificationItem[]; // populada apenas quando autenticada (respeitando RLS por profissional)

  loading: boolean;
  ready: boolean;
  loadError: string | null;
  isAdminAuthenticated: boolean;

  // Login em duas etapas quando a conta tem 2FA (TOTP) ativado.
  mfaPending: boolean;
  mfaFactorId: string | null;
  mfaChallengeId: string | null;
  pendingProfessional: Professional | null;
  mfaEnrolled: boolean;

  init: () => Promise<void>;
  reloadData: () => Promise<void>;

  login: (email: string, password: string, captchaToken?: string) => Promise<ActionResult & { mfaRequired?: boolean }>;
  verifyMfaLogin: (code: string) => Promise<ActionResult>;
  cancelMfaLogin: () => Promise<void>;
  startMfaEnrollment: () => Promise<ActionResult & { qrCode?: string; secret?: string; factorId?: string }>;
  confirmMfaEnrollment: (factorId: string, code: string) => Promise<ActionResult>;
  unenrollMfa: (factorId: string) => Promise<ActionResult>;
  refreshMfaStatus: () => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (newPassword: string) => Promise<ActionResult>;

  addAppointment: (
    a: Omit<Appointment, "id" | "createdAt" | "status"> & { clientId?: string }
  ) => Promise<ActionResult & { appointment?: Appointment }>;
  updateAppointment: (
    id: string,
    patch: Partial<Omit<Appointment, "id" | "createdAt" | "status">>
  ) => Promise<ActionResult>;
  cancelAppointment: (id: string) => Promise<ActionResult>;
  deleteAppointment: (id: string) => Promise<ActionResult>;
  fetchAppointments: () => Promise<void>;

  addBlockedDate: (professionalId: string, date: string, reason?: string) => Promise<ActionResult>;
  removeBlockedDate: (id: string) => Promise<ActionResult>;

  addBlockedRange: (range: Omit<BlockedRange, "id">) => Promise<ActionResult>;
  removeBlockedRange: (id: string) => Promise<ActionResult>;

  updateBusinessHours: (professionalId: string, weekday: Weekday, hours: DayHours) => Promise<ActionResult>;

  addService: (service: Omit<Service, "id"> & { id?: string }) => Promise<ActionResult>;
  updateService: (id: string, patch: Partial<Service>) => Promise<ActionResult>;
  removeService: (id: string) => Promise<ActionResult>;

  addProfessional: (professional: {
    name: string;
    email: string;
    role: "admin" | "staff";
    whatsapp: string;
    infiniteTag?: string;
  }) => Promise<ActionResult & { temporaryPassword?: string; loginWarning?: string }>;
  updateProfessional: (
    id: string,
    patch: { name?: string; role?: "admin" | "staff"; active?: boolean; whatsapp?: string; infiniteTag?: string | null }
  ) => Promise<ActionResult>;
  removeProfessional: (id: string) => Promise<ActionResult>;

  fetchAuditLog: () => Promise<void>;

  fetchNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<ActionResult>;
  markAllNotificationsRead: () => Promise<ActionResult>;
}

function normalizeInfiniteTag(tag: string | undefined | null): string | null {
  const trimmed = (tag ?? "").trim().replace(/^\$+/, "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || `servico-${Date.now()}`
  );
}

function mapProfessionalRow(row: any): Professional {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    whatsapp: row.whatsapp ?? "",
    infiniteTag: row.infinite_tag ?? null,
    role: row.role,
    active: row.active,
  };
}

function mapServiceRow(row: any): Service {
  return {
    id: row.id,
    professionalId: row.professional_id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    durationMin: row.duration_min,
    price: Number(row.price),
    active: row.active,
  };
}

function mapAppointmentRow(row: any): Appointment {
  return {
    id: row.id,
    professionalId: row.professional_id,
    serviceIds: row.service_ids ?? (row.service_id ? [row.service_id] : []),
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    clientName: row.client_name,
    clientPhone: row.client_phone,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    status: row.status,
  };
}

function mapBlockedDateRow(row: any): BlockedDate {
  return { id: row.id, professionalId: row.professional_id, date: row.date, reason: row.reason ?? undefined };
}

function mapBlockedRangeRow(row: any): BlockedRange {
  return {
    id: row.id,
    professionalId: row.professional_id,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    reason: row.reason ?? undefined,
  };
}

function mapAuditLogRow(row: any): AuditLogEntry {
  return {
    id: row.id,
    actorEmail: row.actor_email ?? null,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    changes: row.changes ?? null,
    createdAt: row.created_at,
  };
}

function mapNotificationRow(row: any): NotificationItem {
  return {
    id: row.id,
    professionalId: row.professional_id,
    type: row.type,
    message: row.message,
    appointmentId: row.appointment_id ?? null,
    clientId: row.client_id ?? null,
    createdAt: row.created_at,
    readAt: row.read_at ?? null,
  };
}

function findProfessionalByEmail(professionals: Professional[], email?: string | null): Professional | null {
  if (!email) return null;
  const lower = email.toLowerCase();
  return professionals.find((p) => p.email.toLowerCase() === lower) ?? null;
}

async function fetchCoreOnce() {
  return Promise.all([
    supabase.from("professionals").select("*").order("created_at"),
    supabase.from("services").select("*").order("category_id"),
    supabase.from("professional_hours").select("*"),
    supabase.from("blocked_dates").select("*"),
    supabase.from("blocked_ranges").select("*"),
  ]);
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Redes móveis podem falhar na primeira tentativa; tenta mais algumas vezes
// antes de desistir, para não deixar a tela de agendamento vazia à toa.
async function fetchCoreWithRetry(retries = 2) {
  let result = await fetchCoreOnce();
  let attempt = 0;
  while (result.some((r) => r.error) && attempt < retries) {
    await wait(700 * (attempt + 1));
    result = await fetchCoreOnce();
    attempt++;
  }
  return result;
}

function applyCoreResult(
  set: (partial: Partial<AppState>) => void,
  result: Awaited<ReturnType<typeof fetchCoreOnce>>
) {
  const [professionalsRes, servicesRes, hoursRes, blockedDatesRes, blockedRangesRes] = result;
  const businessHoursByProfessional: Record<string, Record<Weekday, DayHours>> = {};
  for (const row of hoursRes.data ?? []) {
    businessHoursByProfessional[row.professional_id] = row.business_hours ?? defaultBusinessHours;
  }
  const coreError = professionalsRes.error ?? servicesRes.error ?? hoursRes.error ?? null;
  set({
    professionals: (professionalsRes.data ?? []).map(mapProfessionalRow),
    services: (servicesRes.data ?? []).map(mapServiceRow),
    businessHoursByProfessional,
    blockedDates: (blockedDatesRes.data ?? []).map(mapBlockedDateRow),
    blockedRanges: (blockedRangesRes.data ?? []).map(mapBlockedRangeRow),
    loadError: coreError
      ? `Não foi possível carregar os dados. Verifique sua internet. (detalhe técnico: ${(coreError as any).message ?? coreError})`
      : null,
  });
}

export const useAppStore = create<AppState>()((set, get) => ({
  professionals: [],
  currentProfessional: null,
  isAdmin: false,
  services: [],
  businessHoursByProfessional: {},
  blockedDates: [],
  blockedRanges: [],
  appointments: [],
  auditLog: [],
  notifications: [],
  loading: false,
  ready: false,
  loadError: null,
  isAdminAuthenticated: false,
  mfaPending: false,
  mfaFactorId: null,
  mfaChallengeId: null,
  pendingProfessional: null,
  mfaEnrolled: false,

  init: async () => {
    if (get().ready) return;
    set({ loading: true });

    const [coreResult, sessionRes] = await Promise.all([
      fetchCoreWithRetry(),
      supabase.auth.getSession(),
    ]);
    applyCoreResult(set, coreResult);

    const session = sessionRes.data.session;
    const professionals = get().professionals;
    const currentProfessional = session ? findProfessionalByEmail(professionals, session.user.email) : null;

    // Uma sessão sem profissional correspondente não é um erro: pode ser
    // uma cliente logada (área /conta), que é tratada por outro store.
    set({
      isAdminAuthenticated: !!currentProfessional,
      currentProfessional,
      isAdmin: currentProfessional?.role === "admin",
      loading: false,
      ready: true,
    });

    if (currentProfessional) {
      get().fetchAppointments();
      get().fetchNotifications();
      get().refreshMfaStatus();
    }

    supabase.auth.onAuthStateChange(async (_event: string, newSession: { user: { email?: string } } | null) => {
      if (!newSession) {
        set({ isAdminAuthenticated: false, currentProfessional: null, isAdmin: false, appointments: [], notifications: [] });
        return;
      }
      const prof = findProfessionalByEmail(get().professionals, newSession.user.email);
      if (!prof) {
        // Sessão de uma cliente (ou conta sem papel nenhum) — não mexe
        // no estado da área administrativa.
        set({ isAdminAuthenticated: false, currentProfessional: null, isAdmin: false, appointments: [], notifications: [] });
        return;
      }
      // Se a conta tem 2FA ativado e esta sessão ainda não passou pela
      // verificação do código, não libera o acesso — fica pendente até
      // verifyMfaLogin confirmar.
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData && aalData.nextLevel === "aal2" && aalData.currentLevel !== "aal2") {
        return;
      }
      set({ isAdminAuthenticated: true, currentProfessional: prof, isAdmin: prof.role === "admin" });
      get().fetchAppointments();
      get().fetchNotifications();
      get().refreshMfaStatus();
    });
  },

  reloadData: async () => {
    set({ loading: true });
    const result = await fetchCoreWithRetry();
    applyCoreResult(set, result);
    set({ loading: false });
  },

  login: async (email, password, captchaToken) => {
    const { data: fnData, error: fnError } = await supabase.functions.invoke("secure-login", {
      body: { email, password, captchaToken },
    });
    if (fnError || !fnData?.ok) {
      let detail: string | undefined = fnData?.error;
      if (!detail && fnError && "context" in fnError) {
        try {
          const errBody = await (fnError as { context: Response }).context.json();
          detail = errBody?.error;
        } catch {
          // mantém o fallback abaixo se o corpo do erro não vier em JSON
        }
      }
      return { ok: false, error: detail ?? fnError?.message ?? "Não foi possível entrar." };
    }

    const { error: sessionError } = await supabase.auth.setSession({
      access_token: fnData.session.access_token,
      refresh_token: fnData.session.refresh_token,
    });
    if (sessionError) return { ok: false, error: sessionError.message };

    const prof = findProfessionalByEmail(get().professionals, email);
    if (!prof) {
      await supabase.auth.signOut();
      return { ok: false, error: "Sua conta não está associada a nenhuma profissional cadastrada." };
    }
    if (!prof.active) {
      await supabase.auth.signOut();
      return { ok: false, error: "Este acesso foi desativado. Fale com a administradora." };
    }

    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalData && aalData.nextLevel === "aal2" && aalData.currentLevel !== "aal2") {
      const { data: factorsData } = await supabase.auth.mfa.listFactors();
      const factor = factorsData?.totp?.find((f) => f.status === "verified");
      if (!factor) {
        await supabase.auth.signOut();
        return { ok: false, error: "Não foi possível confirmar a verificação em duas etapas desta conta." };
      }
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: factor.id,
      });
      if (challengeError) {
        await supabase.auth.signOut();
        return { ok: false, error: challengeError.message };
      }
      set({ mfaPending: true, mfaFactorId: factor.id, mfaChallengeId: challengeData.id, pendingProfessional: prof });
      return { ok: true, mfaRequired: true };
    }

    set({ isAdminAuthenticated: true, currentProfessional: prof, isAdmin: prof.role === "admin" });
    await get().fetchAppointments();
    get().fetchNotifications();
    get().refreshMfaStatus();
    return { ok: true };
  },

  verifyMfaLogin: async (code) => {
    const { mfaFactorId, mfaChallengeId, pendingProfessional } = get();
    if (!mfaFactorId || !mfaChallengeId || !pendingProfessional) {
      return { ok: false, error: "Sessão de verificação expirada. Faça login novamente." };
    }
    const { error } = await supabase.auth.mfa.verify({
      factorId: mfaFactorId,
      challengeId: mfaChallengeId,
      code,
    });
    if (error) return { ok: false, error: "Código inválido. Tente novamente." };
    set({
      isAdminAuthenticated: true,
      currentProfessional: pendingProfessional,
      isAdmin: pendingProfessional.role === "admin",
      mfaPending: false,
      mfaFactorId: null,
      mfaChallengeId: null,
      pendingProfessional: null,
      mfaEnrolled: true,
    });
    await get().fetchAppointments();
    get().fetchNotifications();
    return { ok: true };
  },

  cancelMfaLogin: async () => {
    await supabase.auth.signOut();
    set({ mfaPending: false, mfaFactorId: null, mfaChallengeId: null, pendingProfessional: null });
  },

  startMfaEnrollment: async () => {
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
    if (error) return { ok: false, error: error.message };
    return { ok: true, qrCode: data.totp.qr_code, secret: data.totp.secret, factorId: data.id };
  },

  confirmMfaEnrollment: async (factorId, code) => {
    const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
    if (challengeError) return { ok: false, error: challengeError.message };
    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challengeData.id,
      code,
    });
    if (verifyError) return { ok: false, error: "Código inválido. Verifique o app autenticador e tente novamente." };
    set({ mfaEnrolled: true });
    return { ok: true };
  },

  unenrollMfa: async (factorId) => {
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) return { ok: false, error: error.message };
    set({ mfaEnrolled: false });
    return { ok: true };
  },

  refreshMfaStatus: async () => {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) return;
    const enrolled = (data?.totp ?? []).some((f) => f.status === "verified");
    set({ mfaEnrolled: enrolled });
  },

  logout: async () => {
    await supabase.auth.signOut();
    set({
      isAdminAuthenticated: false,
      currentProfessional: null,
      isAdmin: false,
      appointments: [],
      notifications: [],
      mfaPending: false,
      mfaFactorId: null,
      mfaChallengeId: null,
      pendingProfessional: null,
    });
  },

  changePassword: async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  fetchAppointments: async () => {
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .order("date", { ascending: true })
      .order("start_time", { ascending: true });
    if (!error) {
      set({ appointments: (data ?? []).map(mapAppointmentRow) });
    }
  },

  addAppointment: async (a) => {
    const payload = {
      professional_id: a.professionalId,
      service_ids: a.serviceIds,
      date: a.date,
      start_time: a.startTime,
      end_time: a.endTime,
      client_name: a.clientName,
      client_phone: a.clientPhone,
      client_id: a.clientId ?? null,
      notes: a.notes ?? null,
    };

    // Agendamentos agora exigem login (cliente dona ou profissional/admin
    // criando manualmente) — em ambos os casos a RLS libera a releitura.
    const { data, error } = await supabase.from("appointments").insert(payload).select().single();
    if (error) return { ok: false, error: error.message };
    const appointment = mapAppointmentRow(data);
    if (get().isAdminAuthenticated) {
      set((s) => ({ appointments: [...s.appointments, appointment] }));
    }
    return { ok: true, appointment };
  },

  updateAppointment: async (id, patch) => {
    const payload: Record<string, unknown> = {};
    if (patch.professionalId !== undefined) payload.professional_id = patch.professionalId;
    if (patch.serviceIds !== undefined) payload.service_ids = patch.serviceIds;
    if (patch.date !== undefined) payload.date = patch.date;
    if (patch.startTime !== undefined) payload.start_time = patch.startTime;
    if (patch.endTime !== undefined) payload.end_time = patch.endTime;
    if (patch.clientName !== undefined) payload.client_name = patch.clientName;
    if (patch.clientPhone !== undefined) payload.client_phone = patch.clientPhone;
    if (patch.notes !== undefined) payload.notes = patch.notes ?? null;

    const { data, error } = await supabase.from("appointments").update(payload).eq("id", id).select().single();
    if (error) return { ok: false, error: error.message };
    const appointment = mapAppointmentRow(data);
    set((s) => ({ appointments: s.appointments.map((a) => (a.id === id ? appointment : a)) }));
    return { ok: true };
  },

  cancelAppointment: async (id) => {
    const { error } = await supabase
      .from("appointments")
      .update({ status: "cancelado" })
      .eq("id", id);
    if (error) return { ok: false, error: error.message };
    set((s) => ({
      appointments: s.appointments.map((a) => (a.id === id ? { ...a, status: "cancelado" } : a)),
    }));
    return { ok: true };
  },

  deleteAppointment: async (id) => {
    const { error } = await supabase.from("appointments").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    set((s) => ({ appointments: s.appointments.filter((a) => a.id !== id) }));
    return { ok: true };
  },

  addBlockedDate: async (professionalId, date, reason) => {
    const { data, error } = await supabase
      .from("blocked_dates")
      .insert({ professional_id: professionalId, date, reason: reason ?? null })
      .select()
      .single();
    if (error) return { ok: false, error: error.message };
    set((s) => ({ blockedDates: [...s.blockedDates, mapBlockedDateRow(data)] }));
    return { ok: true };
  },

  removeBlockedDate: async (id) => {
    const { error } = await supabase.from("blocked_dates").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    set((s) => ({ blockedDates: s.blockedDates.filter((b) => b.id !== id) }));
    return { ok: true };
  },

  addBlockedRange: async (range) => {
    const { data, error } = await supabase
      .from("blocked_ranges")
      .insert({
        professional_id: range.professionalId,
        date: range.date,
        start_time: range.startTime,
        end_time: range.endTime,
        reason: range.reason ?? null,
      })
      .select()
      .single();
    if (error) return { ok: false, error: error.message };
    set((s) => ({ blockedRanges: [...s.blockedRanges, mapBlockedRangeRow(data)] }));
    return { ok: true };
  },

  removeBlockedRange: async (id) => {
    const { error } = await supabase.from("blocked_ranges").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    set((s) => ({ blockedRanges: s.blockedRanges.filter((b) => b.id !== id) }));
    return { ok: true };
  },

  updateBusinessHours: async (professionalId, weekday, hours) => {
    const current = get().businessHoursByProfessional[professionalId] ?? defaultBusinessHours;
    const nextHours = { ...current, [weekday]: hours };
    const { error } = await supabase
      .from("professional_hours")
      .upsert({ professional_id: professionalId, business_hours: nextHours });
    if (error) return { ok: false, error: error.message };
    set((s) => ({
      businessHoursByProfessional: { ...s.businessHoursByProfessional, [professionalId]: nextHours },
    }));
    return { ok: true };
  },

  addService: async (service) => {
    const id = service.id ?? `${slugify(service.name)}-${crypto.randomUUID().slice(0, 8)}`;
    const { data, error } = await supabase
      .from("services")
      .insert({
        id,
        professional_id: service.professionalId,
        category_id: service.categoryId,
        name: service.name,
        description: service.description,
        duration_min: service.durationMin,
        price: service.price,
        active: service.active,
      })
      .select()
      .single();
    if (error) return { ok: false, error: error.message };
    set((s) => ({ services: [...s.services, mapServiceRow(data)] }));
    return { ok: true };
  },

  updateService: async (id, patch) => {
    const payload: Record<string, unknown> = {};
    if (patch.categoryId !== undefined) payload.category_id = patch.categoryId;
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.durationMin !== undefined) payload.duration_min = patch.durationMin;
    if (patch.price !== undefined) payload.price = patch.price;
    if (patch.active !== undefined) payload.active = patch.active;

    const { data, error } = await supabase
      .from("services")
      .update(payload)
      .eq("id", id)
      .select()
      .single();
    if (error) return { ok: false, error: error.message };
    set((s) => ({ services: s.services.map((sv) => (sv.id === id ? mapServiceRow(data) : sv)) }));
    return { ok: true };
  },

  removeService: async (id) => {
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    set((s) => ({ services: s.services.filter((sv) => sv.id !== id) }));
    return { ok: true };
  },

  addProfessional: async (professional) => {
    const email = professional.email.toLowerCase().trim();
    const { data, error } = await supabase
      .from("professionals")
      .insert({
        name: professional.name,
        email,
        role: professional.role,
        whatsapp: professional.whatsapp.trim(),
        infinite_tag: normalizeInfiniteTag(professional.infiniteTag),
      })
      .select()
      .single();
    if (error) return { ok: false, error: error.message };
    const prof = mapProfessionalRow(data);
    const defaultHours = get().businessHoursByProfessional[get().currentProfessional?.id ?? ""] ?? defaultBusinessHours;
    await supabase.from("professional_hours").upsert({ professional_id: prof.id, business_hours: defaultHours });
    set((s) => ({
      professionals: [...s.professionals, prof],
      businessHoursByProfessional: { ...s.businessHoursByProfessional, [prof.id]: defaultHours },
    }));

    const { data: fnData, error: fnError } = await supabase.functions.invoke("create-professional-login", {
      body: { email },
    });
    if (fnError || !fnData?.ok) {
      let detail: string | undefined = fnData?.error;
      if (!detail && fnError && "context" in fnError) {
        try {
          const body = await (fnError as { context: Response }).context.json();
          detail = body?.error;
        } catch {
          // mantém o fallback abaixo se o corpo do erro não vier em JSON
        }
      }
      return {
        ok: true,
        loginWarning:
          detail ??
          fnError?.message ??
          "Não foi possível criar o login automaticamente. Crie manualmente no Supabase (Authentication → Users).",
      };
    }
    return { ok: true, temporaryPassword: fnData.temporaryPassword as string };
  },

  updateProfessional: async (id, patch) => {
    const payload: Record<string, unknown> = {};
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.role !== undefined) payload.role = patch.role;
    if (patch.active !== undefined) payload.active = patch.active;
    if (patch.whatsapp !== undefined) payload.whatsapp = patch.whatsapp.trim();
    if (patch.infiniteTag !== undefined) payload.infinite_tag = normalizeInfiniteTag(patch.infiniteTag);

    const { data, error } = await supabase.from("professionals").update(payload).eq("id", id).select().single();
    if (error) return { ok: false, error: error.message };
    const prof = mapProfessionalRow(data);
    set((s) => ({ professionals: s.professionals.map((p) => (p.id === id ? prof : p)) }));
    return { ok: true };
  },

  removeProfessional: async (id) => {
    if (id === get().currentProfessional?.id) {
      return { ok: false, error: "Você não pode excluir sua própria conta enquanto estiver logada." };
    }

    // Remove primeiro os dados próprios da profissional (serviços, horário,
    // bloqueios) — os agendamentos ficam de fora de propósito: se ela tiver
    // histórico, o banco recusa a exclusão da profissional (chave
    // estrangeira) e pedimos para desativar em vez de excluir.
    await supabase.from("services").delete().eq("professional_id", id);
    await supabase.from("professional_hours").delete().eq("professional_id", id);
    await supabase.from("blocked_dates").delete().eq("professional_id", id);
    await supabase.from("blocked_ranges").delete().eq("professional_id", id);

    const { error } = await supabase.from("professionals").delete().eq("id", id);
    if (error) {
      const hasHistory = /foreign key|violates/i.test(error.message);
      return {
        ok: false,
        error: hasHistory
          ? "Não é possível excluir: esta profissional já tem agendamentos no histórico. Desative-a em vez de excluir, para manter o histórico preservado."
          : error.message,
      };
    }
    set((s) => {
      const businessHoursByProfessional = { ...s.businessHoursByProfessional };
      delete businessHoursByProfessional[id];
      return {
        professionals: s.professionals.filter((p) => p.id !== id),
        services: s.services.filter((sv) => sv.professionalId !== id),
        blockedDates: s.blockedDates.filter((b) => b.professionalId !== id),
        blockedRanges: s.blockedRanges.filter((r) => r.professionalId !== id),
        businessHoursByProfessional,
      };
    });
    return { ok: true };
  },

  fetchAuditLog: async () => {
    const { data, error } = await supabase
      .from("audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (!error) {
      set({ auditLog: (data ?? []).map(mapAuditLogRow) });
    }
  },

  fetchNotifications: async () => {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (!error) {
      set({ notifications: (data ?? []).map(mapNotificationRow) });
    }
  },

  markNotificationRead: async (id) => {
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return { ok: false, error: error.message };
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
    }));
    return { ok: true };
  },

  markAllNotificationsRead: async () => {
    const unreadIds = get().notifications.filter((n) => !n.readAt).map((n) => n.id);
    if (unreadIds.length === 0) return { ok: true };
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .in("id", unreadIds);
    if (error) return { ok: false, error: error.message };
    set((s) => ({
      notifications: s.notifications.map((n) => (unreadIds.includes(n.id) ? { ...n, readAt: new Date().toISOString() } : n)),
    }));
    return { ok: true };
  },
}));
