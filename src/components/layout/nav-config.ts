import {
  Activity,
  BadgeDollarSign,
  BarChart3,
  Boxes,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Factory,
  FileSpreadsheet,
  FileText,
  Hash,

  Landmark,
  LayoutDashboard,
  ListChecks,
  Magnet,
  Package,
  Palette,
  ReceiptText,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/permissions";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Any of these permissions shows the item. */
  permissions: Permission[];
  /** Development phase that delivers the module. Items of later phases are hidden. */
  phase: number;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Phase currently delivered. Raise as modules ship; hidden items never render as dead links. */
export const CURRENT_PHASE = 1;

export const NAV_GROUPS: NavGroup[] = [
  { label: "Overview", items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permissions: ["dashboard.view"], phase: 1 }] },
  {
    label: "Sales",
    items: [
      { href: "/leads", label: "Leads", icon: Magnet, permissions: ["leads.view"], phase: 1 },
      { href: "/customers", label: "Customers", icon: Users, permissions: ["customers.view"], phase: 1 },
      { href: "/quotations", label: "Quotations", icon: FileText, permissions: ["quotations.view"], phase: 1 },
      { href: "/orders", label: "Orders", icon: ShoppingCart, permissions: ["orders.view"], phase: 1 },
    ],
  },
  {
    label: "Creative & Production",
    items: [
      { href: "/design", label: "Design", icon: Palette, permissions: ["orders.view"], phase: 2 },
      { href: "/work-orders", label: "Work Orders", icon: ClipboardList, permissions: ["orders.view"], phase: 2 },
      { href: "/production", label: "Production", icon: Factory, permissions: ["orders.view"], phase: 2 },
      { href: "/quality-control", label: "Quality Control", icon: ClipboardCheck, permissions: ["orders.view"], phase: 2 },
    ],
  },
  {
    label: "Supply Chain",
    items: [
      { href: "/products", label: "Products", icon: Package, permissions: ["products.view"], phase: 1 },
      { href: "/inventory", label: "Inventory", icon: Boxes, permissions: ["products.view"], phase: 3 },
      { href: "/warehouses", label: "Warehouses", icon: Warehouse, permissions: ["products.view"], phase: 3 },
      { href: "/vendors", label: "Vendors", icon: Building2, permissions: ["products.view"], phase: 3 },
      { href: "/suppliers", label: "Suppliers", icon: Truck, permissions: ["products.view"], phase: 3 },
      { href: "/purchasing", label: "Purchasing", icon: ReceiptText, permissions: ["products.view"], phase: 3 },
    ],
  },
  {
    label: "Finance",
    items: [
      { href: "/payments", label: "Payments", icon: Wallet, permissions: ["payments.view"], phase: 1 },
      { href: "/expenses", label: "Expenses", icon: BadgeDollarSign, permissions: ["costs.view"], phase: 4 },
      { href: "/receivables", label: "Receivables", icon: FileSpreadsheet, permissions: ["payments.view"], phase: 4 },
      { href: "/payables", label: "Payables", icon: FileSpreadsheet, permissions: ["costs.view"], phase: 4 },
      { href: "/cash-bank", label: "Cash & Bank", icon: Landmark, permissions: ["payments.view"], phase: 4 },
      { href: "/financial-reports", label: "Financial Reports", icon: BarChart3, permissions: ["costs.view"], phase: 4 },
    ],
  },
  {
    label: "Management",
    items: [
      { href: "/employees", label: "Employees", icon: UserCog, permissions: ["users.manage"], phase: 5 },
      { href: "/tasks", label: "Tasks", icon: ListChecks, permissions: ["dashboard.view"], phase: 5 },
      { href: "/reports", label: "Reports", icon: BarChart3, permissions: ["dashboard.view"], phase: 4 },
      { href: "/activity", label: "Activity Log", icon: Activity, permissions: ["activity.view"], phase: 1 },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/settings/users", label: "Users & Roles", icon: Users, permissions: ["users.manage"], phase: 1 },
      { href: "/settings/permissions", label: "Permissions", icon: ShieldCheck, permissions: ["roles.manage"], phase: 1 },
      { href: "/settings/numbering", label: "Document Numbering", icon: Hash, permissions: ["numbering.manage"], phase: 1 },
      { href: "/settings/company", label: "Company Profile", icon: Building2, permissions: ["settings.manage"], phase: 1 },
      { href: "/settings/system", label: "System Settings", icon: Settings2, permissions: ["settings.manage"], phase: 1 },
    ],
  },
];

export function visibleNav(can: (p: Permission) => boolean, phase = CURRENT_PHASE): NavGroup[] {
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.phase <= phase && i.permissions.some(can)) })).filter((g) => g.items.length > 0);
}

