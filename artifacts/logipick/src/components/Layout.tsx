import { Link, useLocation, useRoute } from "wouter";
import { Home, LayoutGrid, ShoppingCart, ClipboardList, Receipt, Settings as SettingsIcon, LogOut, Building2, Menu, X, LayoutDashboard, DownloadCloud, PiggyBank, Bot } from "lucide-react";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { useState } from "react";
import { useCart } from "@/context/CartContext";

const navItems = [
  { href: "/", label: "홈", icon: Home },
  { href: "/category/all", label: "카테고리", icon: LayoutGrid },
  { href: "/cart", label: "장바구니", icon: ShoppingCart },
  { href: "/orders", label: "주문 관리", icon: ClipboardList },
  { href: "/dashboard", label: "현황", icon: LayoutDashboard },
];

const moreNavItems = [
  { href: "/import", label: "상품 가져오기", icon: DownloadCloud },
  { href: "/settlement", label: "정산", icon: Receipt },
  { href: "/settings", label: "설정", icon: SettingsIcon },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const moreNav =
    me?.role === "ADMIN"
      ? [
          { href: "/agent", label: "AI 구매 사원", icon: Bot },
          { href: "/budget", label: "부서 예산", icon: PiggyBank },
          ...moreNavItems,
        ]
      : moreNavItems;
  const { count: cartCount } = useCart();
  const logout = useLogout();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  function handleLogout() {
    logout.mutate(undefined, {
      onSuccess: () => {
        queryClient.clear();
        setLocation("/login");
      },
    });
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* ── Desktop Sidebar ── */}
      <aside className="hidden md:flex w-60 flex-col bg-sidebar border-r border-sidebar-border shrink-0">
        {/* Brand */}
        <div className="px-5 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
              <span className="text-primary-foreground text-xs font-bold">LP</span>
            </div>
            <span className="font-bold text-sidebar-foreground tracking-tight">Logipick</span>
          </div>
        </div>

        {/* Company info */}
        <div className="px-5 py-4 border-b border-sidebar-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-sidebar-foreground truncate">
                {me?.company?.name ?? "로딩 중..."}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {me?.name ?? ""}
              </p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map(({ href, label, icon: Icon }) => (
            <DesktopNavItem key={href} href={href} label={label} Icon={Icon} badge={href === "/cart" ? cartCount : 0} />
          ))}
          <div className="my-2 border-t border-sidebar-border" />
          {moreNav.map(({ href, label, icon: Icon }) => (
            <DesktopNavItem key={href} href={href} label={label} Icon={Icon} />
          ))}
        </nav>

        {/* Logout */}
        <div className="px-3 py-3 border-t border-sidebar-border">
          <button
            data-testid="button-logout"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
          >
            <LogOut className="w-4 h-4" />
            로그아웃
          </button>
        </div>
      </aside>

      {/* ── Mobile overlay drawer ── */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          {/* Drawer panel */}
          <aside className="relative w-72 flex flex-col bg-sidebar h-full shadow-xl">
            {/* Drawer header */}
            <div className="px-5 py-4 border-b border-sidebar-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
                  <span className="text-primary-foreground text-xs font-bold">LP</span>
                </div>
                <span className="font-bold text-sidebar-foreground tracking-tight">Logipick</span>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1 rounded-md text-muted-foreground hover:bg-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Company */}
            <div className="px-5 py-4 border-b border-sidebar-border">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-sidebar-foreground truncate">
                    {me?.company?.name ?? "로딩 중..."}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{me?.name ?? ""}</p>
                </div>
              </div>
            </div>

            {/* Spacer (navigation lives in the bottom tab bar) */}
            <div className="flex-1" />

            {/* Logout */}
            <div className="px-3 py-4 border-t border-sidebar-border">
              <button
                data-testid="button-logout-drawer"
                onClick={() => { handleLogout(); setDrawerOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
              >
                <LogOut className="w-4 h-4" />
                로그아웃
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ── Right side ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile top header */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-border bg-background shrink-0">
          <button
            onClick={() => setDrawerOpen(true)}
            className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors"
            aria-label="메뉴 열기"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
              <span className="text-primary-foreground text-[10px] font-bold">LP</span>
            </div>
            <span className="font-bold text-foreground text-sm tracking-tight">Logipick</span>
          </div>
          {/* Right side spacer to center title */}
          <div className="w-8" />
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto pb-16 md:pb-0">
          {children}
        </main>

        {/* Mobile bottom tab bar */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background border-t border-border flex">
          {navItems.map(({ href, label, icon: Icon }) => (
            <MobileTabItem key={href} href={href} label={label} Icon={Icon} badge={href === "/cart" ? cartCount : 0} />
          ))}
        </nav>
      </div>
    </div>
  );
}

function DesktopNavItem({
  href,
  label,
  Icon,
  onClick,
  badge = 0,
}: {
  href: string;
  label: string;
  Icon: React.ElementType;
  onClick?: () => void;
  badge?: number;
}) {
  const [isActive] = useRoute(href === "/" ? "/" : href + "/:rest*");
  const exactActive = useLocation()[0] === href;
  const active = href === "/" ? exactActive : isActive;

  return (
    <Link
      href={href}
      data-testid={`nav-${label}`}
      onClick={onClick}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
        active
          ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium"
          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      }`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      {label}
      {badge > 0 && (
        <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-[#03C75A] text-white text-[10px] font-bold flex items-center justify-center">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
}

function MobileTabItem({
  href,
  label,
  Icon,
  badge = 0,
}: {
  href: string;
  label: string;
  Icon: React.ElementType;
  badge?: number;
}) {
  const [isActive] = useRoute(href === "/" ? "/" : href + "/:rest*");
  const exactActive = useLocation()[0] === href;
  const active = href === "/" ? exactActive : isActive;

  return (
    <Link
      href={href}
      data-testid={`tab-${label}`}
      className={`relative flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors ${
        active ? "text-primary" : "text-muted-foreground"
      }`}
    >
      <div className="relative">
        <Icon className="w-5 h-5" />
        {badge > 0 && (
          <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-0.5 rounded-full bg-[#03C75A] text-white text-[9px] font-bold flex items-center justify-center">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </div>
      <span className="text-[10px] font-medium">{label}</span>
    </Link>
  );
}
