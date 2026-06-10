import {
  LayoutDashboard,
  GraduationCap,
  DollarSign,
  Users,
  BookOpen,
  ClipboardList,
  BarChart3,
  Settings,
  LogOut,
  FileText,
  Calendar,
  CreditCard,
  Shield,
  UserCheck,
  ShieldCheck,
  Megaphone,
  Users2,
  TrendingUp,
  FileText as FileCheck,
} from "lucide-react";
import bwestLogo from "@/assets/bwest-logo.jpg";
import { Link, useLocation } from "@tanstack/react-router";
import { useAuth, type UserRole } from "@/lib/auth-context";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";

interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
}

const roleNavItems: Record<UserRole, NavItem[]> = {
  student: [
    { title: "Dashboard", url: "/dashboard/student", icon: LayoutDashboard },
    { title: "Grades", url: "/dashboard/student/grades", icon: BookOpen },
    { title: "Finances", url: "/dashboard/student/finances", icon: DollarSign },
    { title: "Schedule", url: "/dashboard/student/schedule", icon: Calendar },
    { title: "Announcements", url: "/dashboard/announcements", icon: Megaphone },
  ],
  faculty: [
    { title: "Dashboard", url: "/dashboard/faculty", icon: LayoutDashboard },
    { title: "Classes", url: "/dashboard/faculty/classes", icon: BookOpen },
    { title: "Enrolled Students", url: "/dashboard/faculty/students", icon: Users },
    { title: "Class Capacity", url: "/dashboard/faculty/class-capacity", icon: TrendingUp },
    { title: "Class Rosters", url: "/dashboard/faculty/rosters", icon: FileText },
    { title: "Attendance", url: "/dashboard/faculty/attendance", icon: UserCheck },
    { title: "Attendance Reports", url: "/dashboard/faculty/attendance-monthly", icon: Calendar },
    { title: "Grades", url: "/dashboard/faculty/grades", icon: BookOpen },
    { title: "Announcements", url: "/dashboard/announcements", icon: Megaphone },
  ],
  finance: [
    { title: "Dashboard", url: "/dashboard/finance", icon: LayoutDashboard },
    { title: "Student Accounts", url: "/dashboard/finance/accounts", icon: Users },
    { title: "Payments", url: "/dashboard/finance/payments", icon: CreditCard },
    { title: "Clearance", url: "/dashboard/finance/clearance", icon: ShieldCheck },
    { title: "Reports", url: "/dashboard/finance/reports", icon: FileText },
    { title: "Announcements", url: "/dashboard/announcements", icon: Megaphone },
  ],
  admin: [
    { title: "Dashboard", url: "/dashboard/admin", icon: LayoutDashboard },
    { title: "Users", url: "/dashboard/admin/users", icon: Users },
    { title: "Applications", url: "/dashboard/admin/applications", icon: ClipboardList },
    { title: "Enrollment", url: "/dashboard/admin/enrollment", icon: Calendar },
    { title: "Reports", url: "/dashboard/admin/analytics", icon: BarChart3 },
    { title: "Security", url: "/dashboard/admin/security", icon: Shield },
    { title: "Settings", url: "/dashboard/admin/settings", icon: Settings },
    { title: "Announcements", url: "/dashboard/announcements", icon: Megaphone },
  ],
  registrar: [
    { title: "Dashboard", url: "/dashboard/registrar", icon: LayoutDashboard },
    { title: "Users", url: "/dashboard/admin/users", icon: Users },
    { title: "Registrations", url: "/dashboard/registrar/registrations", icon: UserCheck },
    { title: "Enrollment", url: "/dashboard/registrar/enrollment", icon: ClipboardList },
    { title: "Subject Offerings", url: "/dashboard/registrar/subjects", icon: BookOpen },
    { title: "Records", url: "/dashboard/registrar/records", icon: FileText },
    { title: "Reports", url: "/dashboard/registrar/reports", icon: FileText },
    { title: "Transcripts", url: "/dashboard/registrar/transcripts", icon: GraduationCap },
    { title: "Announcements", url: "/dashboard/announcements", icon: Megaphone },
  ],
};

const roleLabels: Record<UserRole, string> = {
  student: "Student Portal",
  faculty: "Faculty Portal",
  finance: "Finance Office",
  admin: "Administration",
  registrar: "Registrar Office",
};

export function AppSidebar() {
  const { user, logout } = useAuth();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();

  if (!user) return null;

  const navItems = roleNavItems[user.role];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <img src={bwestLogo} alt="BWEST" className="h-8 w-8 rounded-md object-cover" />
            <div className="flex flex-col gap-0.5">
              <span className="font-heading text-sm font-bold tracking-wide text-sidebar-primary-foreground">
                BWEST College
              </span>
              <span className="text-xs text-sidebar-foreground/60">
                {roleLabels[user.role]}
              </span>
            </div>
          </div>
        )}
        {collapsed && (
          <img src={bwestLogo} alt="BWEST" className="h-7 w-7 rounded-md object-cover" />
        )}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/50">Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const active = location.pathname === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={active}>
                      <Link to={item.url}>
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4">
        {!collapsed && (
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-accent text-xs font-bold text-sidebar-accent-foreground">
              {user.name.split(" ").map(n => n[0]).join("")}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-sidebar-foreground">{user.name}</span>
              <span className="text-[10px] text-sidebar-foreground/50">{user.email}</span>
            </div>
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={logout}>
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Sign Out</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
