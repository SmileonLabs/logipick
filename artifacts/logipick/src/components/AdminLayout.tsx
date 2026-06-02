import { Link, useLocation, useRoute } from "wouter";
import { LayoutDashboard, ClipboardList, LogOut, ShieldCheck, Menu, X, Package, FolderTree, Megaphone, Search } from "lucide-react";
import { useGetMe, useLogout, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

const navItems = [
  { href: "/admin", label: "운영 현황", icon: LayoutDashboard },
  { href: "/admin/orders", label: "주문 처리", icon: ClipboardList },
  { href: "/admin/products", label: "상품 관리", icon: Package },
  { href: "/admin/categories", label: "카테고리", icon: FolderTree },
  { href: "/admin/events", label: "이벤트", icon: Megaphone },
  { href: "/admin/sourcing", label: "소싱", icon: Search },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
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
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 flex-col bg-sidebar border-r border-sidebar-border shrink-0">
        <div className="px-5 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-sidebar-foreground tracking-tight">Logipick 운영</span>
          </div>
        </div>

        <div className="px-5 py-4 border-b border-sidebar-border">
          <p className="text-xs font-semibold text-sidebar-foreground truncate">{me?.name ?? "로딩 중..."}</p>
          <p className="text-xs text-muted-foreground truncate">관리자 콘솔</p>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map(({ href, label, icon: Icon }) => (
            <AdminNavItem key={href} href={href} label={label} Icon={Icon} />
          ))}
        </nav>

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

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative w-72 flex flex-col bg-sidebar h-full shadow-xl">
            <div className="px-5 py-4 border-b border-sidebar-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4 text-primary-foreground" />
                </div>
                <span className="font-bold text-sidebar-foreground tracking-tight">Logipick 운영</span>
              </div>
              <button onClick={() => setDrawerOpen(false)} className="p-1 rounded-md text-muted-foreground hover:bg-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
              {navItems.map(({ href, label, icon: Icon }) => (
                <AdminNavItem key={href} href={href} label={label} Icon={Icon} onClick={() => setDrawerOpen(false)} />
              ))}
            </nav>
            <div className="px-3 py-4 border-t border-sidebar-border">
              <button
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

      {/* Right side */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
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
              <ShieldCheck className="w-3.5 h-3.5 text-primary-foreground" />
            </div>
            <span className="font-bold text-foreground text-sm tracking-tight">운영 콘솔</span>
          </div>
          <div className="w-8" />
        </header>

        <main className="flex-1 overflow-y-auto pb-16 md:pb-0">{children}</main>

        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background border-t border-border flex">
          {navItems.map(({ href, label, icon: Icon }) => (
            <AdminTabItem key={href} href={href} label={label} Icon={Icon} />
          ))}
        </nav>
      </div>
    </div>
  );
}

function AdminNavItem({ href, label, Icon, onClick }: { href: string; label: string; Icon: React.ElementType; onClick?: () => void }) {
  const [isActive] = useRoute(href === "/admin" ? "/admin" : href + "/:rest*");
  const exactActive = useLocation()[0] === href;
  const active = href === "/admin" ? exactActive : isActive;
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
    </Link>
  );
}

function AdminTabItem({ href, label, Icon }: { href: string; label: string; Icon: React.ElementType }) {
  const [isActive] = useRoute(href === "/admin" ? "/admin" : href + "/:rest*");
  const exactActive = useLocation()[0] === href;
  const active = href === "/admin" ? exactActive : isActive;
  return (
    <Link
      href={href}
      data-testid={`tab-${label}`}
      className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors ${
        active ? "text-primary" : "text-muted-foreground"
      }`}
    >
      <Icon className="w-5 h-5" />
      <span className="text-[10px] font-medium">{label}</span>
    </Link>
  );
}
