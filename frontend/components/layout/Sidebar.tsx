"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { usePermissions } from "@/lib/permissions";
import type { PermissionRequirement } from "@/lib/route-access";

type NavItem = {
  name: string;
  href: string;
  icon: string;
  module?: string;
  action?: string;
  requirements?: PermissionRequirement[];
  superOnly?: boolean;
};

const mainItems: NavItem[] = [
  { name: "Dashboard", href: "/dashboard", icon: "📊", module: "document", action: "view" },
  { name: "Documents", href: "/documents", icon: "📄", module: "document", action: "view" },
  { name: "Public Library", href: "/public-library", icon: "📚", module: "document", action: "view" },
  { name: "Favorites", href: "/favorites", icon: "⭐", module: "document", action: "view" },
  { name: "Recent", href: "/recently-opened", icon: "🕒", module: "document", action: "view" },
  { name: "Calendar", href: "/calendar", icon: "📅", module: "calendar", action: "view" },
  { name: "Profile", href: "/profile", icon: "👤" },
];

const adminItems: NavItem[] = [
  { name: "Announcements", href: "/admin/announcements", icon: "📢", module: "announcement", action: "view" },
  { name: "Departments", href: "/admin/departments", icon: "🏢", module: "department", action: "view" },
  { name: "Categories", href: "/admin/categories", icon: "📁", module: "category", action: "view" },
  { name: "Tags", href: "/admin/tags", icon: "🏷️", module: "tag", action: "view" },
  { name: "Users", href: "/admin/users", icon: "👥", module: "user", action: "view" },
  { name: "Roles", href: "/admin/roles", icon: "🎭", module: "role", action: "view" },
  { name: "Permissions", href: "/admin/permissions", icon: "🔐", requirements: [
    { module: "permission", action: "view" },
    { module: "role", action: "view" },
    { module: "role_permission", action: "view" },
  ] },
  { name: "Audit Log", href: "/admin/audit-log", icon: "📋", module: "audit", action: "view" },
  { name: "Settings", href: "/admin/settings", icon: "⚙️", superOnly: true },
];

export default function Sidebar({
  mobileOpen = false,
  onClose,
}: {
  mobileOpen?: boolean;
  onClose?: () => void;
} = {}) {
  const pathname = usePathname();
  const prevPath = useRef(pathname);
  const { has, hasAll, hasRole } = usePermissions();

  useEffect(() => {
    if (prevPath.current !== pathname && mobileOpen) {
      onClose?.();
    }
    prevPath.current = pathname;
  }, [pathname, mobileOpen, onClose]);

  const isVisible = (item: NavItem) => {
    if (item.superOnly) return hasRole("SUPER_ADMIN");
    if (item.requirements) return hasAll(item.requirements);
    if (!item.module || !item.action) return true;
    return has(item.module, item.action);
  };

  const visibleMain = mainItems.filter(isVisible);
  const visibleAdmin = adminItems.filter(isVisible);

  const ItemLink = ({ item }: { item: NavItem }) => {
    const isActive = pathname === item.href;
    return (
      <Link
        href={item.href}
        className={
          isActive
            ? "flex items-center gap-3 px-3 py-2 rounded-lg bg-blue-50 text-blue-700 font-medium"
            : "flex items-center gap-3 px-3 py-2 rounded-lg text-slate-600 hover:bg-white hover:text-slate-900"
        }
      >
        <span className="w-8 text-center">{item.icon}</span>
        {item.name}
      </Link>
    );
  };

  const NavContent = ({ includeMain = false }: { includeMain?: boolean }) => (
    <>
      <nav className="px-3 py-4 space-y-5">
        {includeMain && visibleMain.length > 0 && (
          <div>
            <h2 className="px-3 py-2 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
              Menu
            </h2>
            <div className="grid grid-cols-2 gap-1 md:grid-cols-1">
              {visibleMain.map((item) => (
                <ItemLink key={item.name} item={item} />
              ))}
            </div>
          </div>
        )}
        {visibleAdmin.length > 0 && (
          <div>
            <h2 className="px-3 py-2 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
              Administration
            </h2>
            <div className="grid grid-cols-2 gap-1 md:grid-cols-1">
              {visibleAdmin.map((item) => (
                <ItemLink key={item.name} item={item} />
              ))}
            </div>
          </div>
        )}
      </nav>
    </>
  );

  return (
    <aside
      aria-label="Main navigation"
      className={`w-full bg-slate-50 text-slate-700 md:w-64 md:flex-none ${mobileOpen ? "block" : "hidden"} md:block`}
    >
      <NavContent includeMain />
    </aside>
  );
}
