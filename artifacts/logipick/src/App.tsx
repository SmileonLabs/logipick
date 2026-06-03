import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import React, { useEffect } from "react";

// Components
import Layout from "./components/Layout";
import AdminLayout from "./components/AdminLayout";
import { CartProvider } from "./context/CartContext";
import LandingPagePublic from "./pages/Landing";

// Pages
import LoginPage from "./pages/Login";
import HomePage from "./pages/Home";
import CategoryPage from "./pages/Category";
import ProductDetailPage from "./pages/ProductDetail";
import CartPage from "./pages/Cart";
import ImportPage from "./pages/Import";
import LandingPage from "./pages/Landing";
import DashboardPage from "./pages/Dashboard";
import NewOrderPage from "./pages/NewOrder";
import OrdersPage from "./pages/Orders";
import OrderDetailPage from "./pages/OrderDetail";
import SettlementPage from "./pages/Settlement";
import SettingsPage from "./pages/Settings";
import BudgetInsightsPage from "./pages/BudgetInsights";
import AgentProcurementPage from "./pages/AgentProcurement";
import NotFoundPage from "./pages/not-found";
import AdminDashboardPage from "./pages/AdminDashboard";
import AdminOrdersPage from "./pages/AdminOrders";
import AdminOrderDetailPage from "./pages/AdminOrderDetail";
import AdminProductsPage from "./pages/AdminProducts";
import AdminCategoriesPage from "./pages/AdminCategories";
import AdminEventsPage from "./pages/AdminEvents";
import AdminSourcingPage from "./pages/AdminSourcing";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      retryOnMount: false,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

function AuthGuard({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data: user, isLoading, isError } = useGetMe({
    query: {
      retry: false,
      queryKey: getGetMeQueryKey(),
    }
  });

  useEffect(() => {
    if (!isLoading && isError && location !== "/login" && location !== "/") {
      setLocation("/login");
    }
  }, [isLoading, isError, location, setLocation]);

  if (isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    if (location === "/") return <LandingPagePublic />;
    if (location !== "/login") return null;
  }

  return <>{children}</>;
}

function Router() {
  const { data: user } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const isAdmin = user?.role === "SUPER_ADMIN";

  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route>
        {isAdmin ? (
          <AdminLayout>
            <Switch>
              <Route path="/admin" component={AdminDashboardPage} />
              <Route path="/admin/orders" component={AdminOrdersPage} />
              <Route path="/admin/orders/:id" component={AdminOrderDetailPage} />
              <Route path="/admin/products" component={AdminProductsPage} />
              <Route path="/admin/categories" component={AdminCategoriesPage} />
              <Route path="/admin/events" component={AdminEventsPage} />
              <Route path="/admin/sourcing" component={AdminSourcingPage} />
              <Route component={AdminRedirect} />
            </Switch>
          </AdminLayout>
        ) : (
          <Layout>
            <Switch>
              <Route path="/" component={HomePage} />
              <Route path="/category/:slug" component={CategoryPage} />
              <Route path="/product/:id" component={ProductDetailPage} />
              <Route path="/cart" component={CartPage} />
              <Route path="/import" component={ImportPage} />
              <Route path="/dashboard" component={DashboardPage} />
              <Route path="/order/new" component={NewOrderPage} />
              <Route path="/orders" component={OrdersPage} />
              <Route path="/orders/:id" component={OrderDetailPage} />
              <Route path="/settlement" component={SettlementPage} />
              <Route path="/budget" component={BudgetInsightsPage} />
              <Route path="/agent" component={AgentProcurementPage} />
              <Route path="/settings" component={SettingsPage} />
              <Route component={NotFoundPage} />
            </Switch>
          </Layout>
        )}
      </Route>
    </Switch>
  );
}

function AdminRedirect() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation("/admin");
  }, [setLocation]);
  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <CartProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Switch>
              <Route path="/landing" component={LandingPage} />
              <Route>
                <AuthGuard>
                  <Router />
                </AuthGuard>
              </Route>
            </Switch>
          </WouterRouter>
        </CartProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
