import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import Gym from "./pages/Gym";
import Triathlon from "./pages/Triathlon";
import TrainingPlan from "./pages/TrainingPlan";
import Account from "./pages/Account";
import PersonalRecords from "./pages/PersonalRecords";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import CalendarPage from "./pages/Calendar";
import DesktopSidebar from "./components/DesktopSidebar";
import BottomNav from "./components/BottomNav";

const queryClient = new QueryClient();

const AppLayout = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>
    <div className="flex min-h-screen w-full">
      <DesktopSidebar />
      <main className="flex-1 pb-20 md:pb-0 overflow-auto">{children}</main>
      <BottomNav />
    </div>
  </ProtectedRoute>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/" element={<Index />} />
            <Route path="/dashboard" element={<AppLayout><Dashboard /></AppLayout>} />
            <Route path="/gym" element={<AppLayout><Gym /></AppLayout>} />
            <Route path="/triathlon" element={<AppLayout><Triathlon /></AppLayout>} />
            <Route path="/training-plan" element={<AppLayout><TrainingPlan /></AppLayout>} />
            <Route path="/prs" element={<AppLayout><PersonalRecords /></AppLayout>} />
            <Route path="/calendar" element={<AppLayout><CalendarPage /></AppLayout>} />
            <Route path="/account" element={<AppLayout><Account /></AppLayout>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
