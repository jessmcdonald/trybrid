import { NavLink, useLocation } from "react-router-dom";
import { LayoutDashboard, Dumbbell, Bike, Flag, Trophy, CalendarDays } from "lucide-react";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/gym", label: "Gym", icon: Dumbbell },
  { to: "/triathlon", label: "Triathlon", icon: Bike },
  { to: "/training-plan", label: "Training", icon: Flag },
  { to: "/prs", label: "PRs", icon: Trophy },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
];

const BottomNav = () => {
  const location = useLocation();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-md border-t border-border">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const active = location.pathname === item.to;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className="flex flex-col items-center gap-1 px-3 py-2 transition-colors"
            >
              <item.icon
                className={`h-5 w-5 transition-colors ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              />
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {item.label}
              </span>
              {active && (
                <div className="absolute top-0 h-0.5 w-8 bg-primary rounded-b" />
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
