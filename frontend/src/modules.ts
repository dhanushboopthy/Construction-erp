import type { Role } from "@/api/types";

/** Navigation for the whole ERP. `milestone` marks screens not built yet (docs/ROADMAP.md). */
export interface ModuleLink {
  path: string;
  label: string;
  shortcut: string; // Alt + this key
  roles: Role[];
  milestone?: number;
  purpose: string;
  /** What the sidebar says, when it differs from the screen's own title (Buildora look). */
  navLabel?: string;
}

const ALL: Role[] = ["owner", "counter", "accountant"];

export const MODULES: ModuleLink[] = [
  {
    path: "/",
    label: "Today",
    navLabel: "Dashboard",
    shortcut: "1",
    roles: ALL,
    purpose: "Stock, dues and today's sales at a glance.",
  },
  {
    path: "/sales",
    label: "Sales bills",
    navLabel: "Sales Bills",
    shortcut: "2",
    roles: ALL,
    milestone: 6,
    purpose: "Create GST invoices, with pending balance and remaining stock on the bill.",
  },
  {
    path: "/purchases",
    label: "Purchases",
    shortcut: "3",
    roles: ALL,
    milestone: 4,
    purpose: "Enter supplier bills with unloading, weighbridge and transport charges.",
  },
  {
    path: "/stock",
    label: "Stock",
    navLabel: "Stock / Inventory",
    shortcut: "4",
    roles: ALL,
    milestone: 4,
    purpose: "Quantity per shop and godown, transfers and physical counts.",
  },
  {
    path: "/parties",
    label: "Customers and suppliers",
    navLabel: "Customers & Suppliers",
    shortcut: "5",
    roles: ALL,
    milestone: 2,
    purpose: "Customers, their sites, credit limits and suppliers.",
  },
  {
    path: "/projects",
    label: "Projects",
    shortcut: "j",
    roles: ["owner", "accountant"],
    purpose: "Customer jobs with contract value, progress against what is billed, and dates.",
  },
  {
    path: "/items",
    label: "Items",
    shortcut: "0",
    roles: ALL,
    milestone: 2,
    purpose: "Item master: HSN, GST, units and conversions. Import from Excel.",
  },
  {
    path: "/payments",
    label: "Payments",
    shortcut: "6",
    roles: ALL,
    milestone: 7,
    purpose: "Cash, UPI and bank receipts, allocated to bills.",
  },
  {
    path: "/cash",
    label: "Cash book",
    navLabel: "Cash Book",
    shortcut: "c",
    roles: ALL,
    purpose: "Expenses, cash taken to the bank, and the owner's money in and out.",
  },
  {
    path: "/rates",
    label: "Daily rates",
    navLabel: "Daily Rates",
    shortcut: "7",
    roles: ["owner"],
    milestone: 5,
    purpose: "Today's market rate per item, customer rates and margins.",
  },
  {
    path: "/transport",
    label: "Transport",
    shortcut: "t",
    roles: ["owner", "accountant"],
    milestone: 9,
    purpose: "Hired vehicles, trips and freight, and direct-from-supplier sales.",
  },
  {
    path: "/reports",
    label: "Reports",
    shortcut: "8",
    roles: ["owner", "counter", "accountant"],
    milestone: 12,
    purpose: "Daily closing, profit, dues and sales by customer segment.",
  },
  {
    path: "/metrics",
    label: "Metrics explained",
    navLabel: "Metrics Explained",
    shortcut: "m",
    roles: ["owner"],
    purpose: "What every figure means, how it is worked out, and an example.",
  },
  {
    path: "/settings",
    label: "Settings",
    shortcut: "9",
    roles: ["owner"],
    purpose: "Shop details, users, shops and godown.",
  },
];

export const modulesFor = (role: Role): ModuleLink[] =>
  MODULES.filter((m) => m.roles.includes(role));

/** What a module is for, as written in the list above: the subtitle under a screen's title. */
export const purposeOf = (path: string): string =>
  MODULES.find((m) => m.path === path)?.purpose ?? "";
