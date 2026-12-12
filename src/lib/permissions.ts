import type { Role } from "@/generated/prisma/enums";

/** Chaque rôle n'a que les permissions nécessaires. */
export type Permission =
  | "dashboard.view"
  | "orders.view"
  | "orders.manage"
  | "kitchen.view"
  | "kitchen.update"
  | "catalog.manage"
  | "zones.manage"
  | "promos.manage"
  | "customers.view"
  | "users.manage"
  | "settings.manage"
  | "deliveries.own"
  | "deliveries.assign"
  | "stock.manage"
  | "subscriptions.manage"
  | "notifications.view"
  | "assistant.view";

const ALL: Permission[] = [
  "dashboard.view", "orders.view", "orders.manage", "kitchen.view", "kitchen.update",
  "catalog.manage", "zones.manage", "promos.manage", "customers.view", "users.manage",
  "settings.manage", "deliveries.own", "deliveries.assign", "stock.manage", "subscriptions.manage",
  "notifications.view", "assistant.view",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ALL,
  ADMIN: ALL.filter((p) => p !== "users.manage"),
  KITCHEN_MANAGER: ["kitchen.view", "kitchen.update", "orders.view", "catalog.manage", "stock.manage"],
  KITCHEN_STAFF: ["kitchen.view", "kitchen.update"],
  ORDER_MANAGER: ["dashboard.view", "orders.view", "orders.manage", "kitchen.view", "customers.view", "deliveries.assign", "subscriptions.manage", "notifications.view"],
  COURIER: ["deliveries.own"],
  CUSTOMER: [],
};

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super administrateur",
  ADMIN: "Administrateur",
  KITCHEN_MANAGER: "Responsable de cuisine",
  KITCHEN_STAFF: "Employé de cuisine",
  ORDER_MANAGER: "Responsable des commandes",
  COURIER: "Livreur",
  CUSTOMER: "Client",
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isStaff(role: Role): boolean {
  return role !== "CUSTOMER";
}
