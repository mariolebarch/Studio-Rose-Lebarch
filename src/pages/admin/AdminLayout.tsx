import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate, Link } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  Ban,
  Sparkles,
  Clock,
  Settings,
  LogOut,
  Menu,
  X,
  Users,
  ClipboardList,
  ShieldAlert,
  ArrowLeft,
  ChevronRight,
  Bell,
} from "lucide-react";
import { Monogram } from "../../components/decor/Icons";
import { useAppStore } from "../../store/useAppStore";

const NOTIFICATIONS_POLL_MS = 60000;

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Atalhos da barra inferior do celular; o restante fica em "Menu". */
const mobileTabs: NavItem[] = [
  { to: "/admin", label: "Painel", icon: LayoutDashboard, end: true },
  { to: "/admin/agenda", label: "Agenda", icon: CalendarDays },
  { to: "/admin/bloqueios", label: "Bloqueios", icon: Ban },
  { to: "/admin/servicos", label: "Serviços", icon: Sparkles },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const logout = useAppStore((s) => s.logout);
  const currentProfessional = useAppStore((s) => s.currentProfessional);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const mfaEnrolled = useAppStore((s) => s.mfaEnrolled);
  const notifications = useAppStore((s) => s.notifications);
  const fetchNotifications = useAppStore((s) => s.fetchNotifications);
  const [mobileOpen, setMobileOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  useEffect(() => {
    if (!currentProfessional) return;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, NOTIFICATIONS_POLL_MS);
    return () => clearInterval(interval);
  }, [currentProfessional, fetchNotifications]);

  const navGroups: NavGroup[] = [
    {
      label: "Operação",
      items: [
        { to: "/admin", label: "Painel", icon: LayoutDashboard, end: true },
        { to: "/admin/agenda", label: "Agenda", icon: CalendarDays },
        { to: "/admin/notificacoes", label: "Notificações", icon: Bell },
        { to: "/admin/bloqueios", label: "Bloqueios", icon: Ban },
      ],
    },
    {
      label: "Cadastros",
      items: [
        { to: "/admin/servicos", label: "Serviços", icon: Sparkles },
        { to: "/admin/horarios", label: "Horário de funcionamento", icon: Clock },
        ...(isAdmin ? [{ to: "/admin/profissionais", label: "Profissionais", icon: Users }] : []),
      ],
    },
    {
      label: "Sistema",
      items: [
        { to: "/admin/configuracoes", label: "Configurações", icon: Settings },
        ...(isAdmin ? [{ to: "/admin/auditoria", label: "Auditoria", icon: ClipboardList }] : []),
      ],
    },
  ];

  // Páginas sem atalho próprio na barra inferior acendem o item "Menu".
  const currentPath = pathname.replace(/\/+$/, "");
  const isOnTab = mobileTabs.some((t) => (t.end ? currentPath === t.to : currentPath.startsWith(t.to)));

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-cream-100 lg:flex">
      <aside className="hidden lg:flex flex-col w-60 shrink-0 h-screen sticky top-0 bg-rose-900 text-blush-100">
        <SidebarBrand professionalName={currentProfessional?.name} onNavigate={() => {}} />
        <SidebarContent navGroups={navGroups} unreadCount={unreadCount} onNavigate={() => {}} onLogout={handleLogout} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside
            className="absolute right-0 top-0 h-full w-72 max-w-[85vw] bg-rose-900 text-blush-100 flex flex-col shadow-soft"
            style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <div className="flex items-center justify-between pr-2">
              <SidebarBrand professionalName={currentProfessional?.name} onNavigate={() => setMobileOpen(false)} />
              <button
                onClick={() => setMobileOpen(false)}
                className="h-11 w-11 shrink-0 flex items-center justify-center rounded-xl text-blush-100 active:bg-rose-800"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent
              navGroups={navGroups}
              unreadCount={unreadCount}
              onNavigate={() => setMobileOpen(false)}
              onLogout={handleLogout}
            />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0">
        {/* O espaço do notch fica fora da altura da barra, para não espremer o conteúdo no app
            instalado. O fundo escuro mantém legíveis o relógio e a bateria, que o iOS desenha em branco. */}
        <header
          className="lg:hidden sticky top-0 z-30 bg-rose-900 text-cream-50"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="h-12 px-4 sm:px-6 flex items-center justify-between gap-3">
            <Link to="/admin" className="h-full flex items-center gap-2.5 min-w-0">
              <Monogram variant="light" className="h-7 w-7 shrink-0" />
              <span className="font-display text-lg leading-none truncate">Studio Rosely</span>
            </Link>
            <div className="flex items-center gap-3 shrink-0">
              {currentProfessional?.name && (
                <span className="text-xs font-medium text-blush-200 truncate max-w-28">{currentProfessional.name}</span>
              )}
              <Link to="/admin/notificacoes" aria-label="Notificações" className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg active:bg-rose-800">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-gold-400" aria-hidden />
                )}
              </Link>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 pt-4 pb-[calc(5rem_+_env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pt-6 lg:pb-8">
          {isAdmin && !mfaEnrolled && (
            <Link
              to="/admin/configuracoes"
              className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-amber-800 hover:bg-amber-100 transition-colors"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span className="flex-1 min-w-0 text-xs leading-snug">
                <strong className="font-semibold">Ative a verificação em duas etapas (2FA).</strong> Sua conta ainda
                não tem essa proteção.
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </Link>
          )}
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Navegação principal"
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-blush-200"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="h-14 max-w-xl mx-auto grid grid-cols-5">
          {mobileTabs.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => tabClass(isActive)}>
              <item.icon className="h-5 w-5" />
              {item.label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={mobileOpen}
            className={tabClass(!isOnTab)}
          >
            <Menu className="h-5 w-5" />
            Menu
          </button>
        </div>
      </nav>
    </div>
  );
}

function tabClass(active: boolean) {
  return `flex flex-col items-center justify-center gap-1 border-t-2 text-[11px] leading-none transition-colors ${
    active
      ? "border-rose-600 text-rose-700 font-semibold"
      : "border-transparent text-ink-500 font-medium active:bg-blush-50"
  }`;
}

function SidebarBrand({
  professionalName,
  onNavigate,
}: {
  professionalName?: string;
  onNavigate: () => void;
}) {
  return (
    <Link to="/admin" onClick={onNavigate} className="flex items-center gap-2.5 min-w-0 px-5 py-4">
      <Monogram variant="light" className="h-8 w-8 shrink-0" />
      <div className="min-w-0">
        <p className="font-display text-lg text-cream-50 leading-tight truncate">
          {professionalName ?? "Studio Rosely"}
        </p>
        <p className="text-[11px] text-blush-200/80">Painel administrativo</p>
      </div>
    </Link>
  );
}

const sidebarItemClass =
  "flex items-center gap-3 w-full min-h-11 lg:min-h-10 rounded-lg px-3 text-sm font-medium transition-colors";
const sidebarIdleClass = "text-blush-200/90 hover:bg-rose-800/60 hover:text-white";

function SidebarContent({
  navGroups,
  unreadCount,
  onNavigate,
  onLogout,
}: {
  navGroups: NavGroup[];
  unreadCount: number;
  onNavigate: () => void;
  onLogout: () => void;
}) {
  return (
    <>
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pb-3 space-y-4">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wide text-blush-200/70">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `${sidebarItemClass} ${isActive ? "bg-rose-700 text-white" : sidebarIdleClass}`
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 min-w-0 truncate">{item.label}</span>
                  {item.to === "/admin/notificacoes" && unreadCount > 0 && (
                    <span className="shrink-0 rounded-full bg-gold-400 text-rose-900 text-[11px] font-bold px-1.5 min-w-5 text-center">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-rose-800 px-3 py-2 space-y-0.5">
        <Link to="/" onClick={onNavigate} className={`${sidebarItemClass} ${sidebarIdleClass}`}>
          <ArrowLeft className="h-4 w-4 shrink-0" /> Voltar para o site
        </Link>
        <button onClick={onLogout} className={`${sidebarItemClass} ${sidebarIdleClass}`}>
          <LogOut className="h-4 w-4 shrink-0" /> Sair
        </button>
      </div>
    </>
  );
}
