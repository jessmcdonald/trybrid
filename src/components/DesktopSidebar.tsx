import { NavLink, useLocation } from "react-router-dom";
import { LayoutDashboard, Dumbbell, Bike, Flag, User, Zap, Trophy, CalendarDays } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/gym", label: "Gym", icon: Dumbbell },
  { to: "/triathlon", label: "Triathlon", icon: Bike },
  { to: "/training-plan", label: "Training", icon: Flag },
  { to: "/prs", label: "PRs", icon: Trophy },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/account", label: "Account", icon: User },
];

const DesktopSidebar = () => {
  const location = useLocation();
  const { signOut, user } = useAuth();

  return (
    <aside className="hidden md:flex flex-col w-64 h-screen bg-card border-r border-border sticky top-0">
      <div className="p-6 flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center">
          <Zap className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="text-xl font-display tracking-widest text-foreground uppercase">
          Trybrid
        </span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active = location.pathname === item.to;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold uppercase tracking-wider transition-all ${
                active
                  ? "bg-primary/10 text-primary border border-primary/20"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground border border-transparent"
              }`}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="px-3 mb-4">
        <p className="text-xs text-muted-foreground truncate px-4">{user?.email}</p>
      </div>
    </aside>
  );
};

export default DesktopSidebar;
