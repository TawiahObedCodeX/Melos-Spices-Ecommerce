export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",
  ANALYTICS_VIEW: "analytics.view",
  PRODUCTS_VIEW: "products.view",
  PRODUCTS_MANAGE: "products.manage",
  CATEGORIES_MANAGE: "categories.manage",
  ORDERS_VIEW: "orders.view",
  ORDERS_MANAGE: "orders.manage",
  ORDERS_CANCEL: "orders.cancel",
  PAYMENTS_VIEW: "payments.view",
  REFUNDS_VIEW: "refunds.view",
  REFUNDS_MANAGE: "refunds.manage",
  INVENTORY_VIEW: "inventory.view",
  INVENTORY_MANAGE: "inventory.manage",
  CUSTOMERS_VIEW: "customers.view",
  PROMOTIONS_MANAGE: "promotions.manage",
  REVIEWS_MODERATE: "reviews.moderate",
  SUPPORT_VIEW: "support.view",
  SUPPORT_MANAGE: "support.manage",
  CHATBOT_MANAGE: "chatbot.manage",
  NOTIFICATIONS_VIEW: "notifications.view",
  REPORTS_VIEW: "reports.view",
  REPORTS_EXPORT: "reports.export",
  STAFF_MANAGE: "staff.manage",
  SETTINGS_MANAGE: "settings.manage",
  SHIPPING_MANAGE: "shipping.manage",
  AUDIT_VIEW: "audit.view",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: PermissionKey[] = Object.values(PERMISSIONS);

export const PERMISSION_DESCRIPTIONS: Record<PermissionKey, string> = {
  "dashboard.view": "View the admin dashboard",
  "analytics.view": "View sales and customer analytics",
  "products.view": "View products and catalogue data",
  "products.manage": "Create, edit and archive products",
  "categories.manage": "Create, edit and archive categories",
  "orders.view": "View orders and customer order data",
  "orders.manage": "Update order status, notes and fulfilment",
  "orders.cancel": "Cancel orders with a recorded reason",
  "payments.view": "View payment attempts and status",
  "refunds.view": "View refund requests",
  "refunds.manage": "Approve, reject and process refunds",
  "inventory.view": "View stock levels and movements",
  "inventory.manage": "Adjust, restock and reconcile stock",
  "customers.view": "View customer accounts and order history",
  "promotions.manage": "Manage coupons and promotions",
  "reviews.moderate": "Approve or reject product reviews",
  "support.view": "View customer support conversations",
  "support.manage": "Reply to and resolve support conversations",
  "chatbot.manage": "View chatbot usage and escalate conversations",
  "notifications.view": "View the notification outbox",
  "reports.view": "View business reports",
  "reports.export": "Export reports as CSV or Excel",
  "staff.manage": "Manage staff accounts and roles",
  "settings.manage": "Manage store settings and configuration",
  "shipping.manage": "Manage shipping zones and methods",
  "audit.view": "View the immutable audit log",
};

export const ROLE_PERMISSIONS: Record<string, PermissionKey[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  ADMIN: ALL_PERMISSIONS,
  INVENTORY_MANAGER: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCTS_VIEW,
    PERMISSIONS.PRODUCTS_MANAGE,
    PERMISSIONS.INVENTORY_VIEW,
    PERMISSIONS.INVENTORY_MANAGE,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.REPORTS_EXPORT,
    PERMISSIONS.ANALYTICS_VIEW,
  ],
  ORDER_MANAGER: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ANALYTICS_VIEW,
    PERMISSIONS.ORDERS_VIEW,
    PERMISSIONS.ORDERS_MANAGE,
    PERMISSIONS.ORDERS_CANCEL,
    PERMISSIONS.PAYMENTS_VIEW,
    PERMISSIONS.REFUNDS_VIEW,
    PERMISSIONS.REFUNDS_MANAGE,
    PERMISSIONS.INVENTORY_VIEW,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.SHIPPING_MANAGE,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.REPORTS_EXPORT,
  ],
  CUSTOMER_SUPPORT: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ORDERS_VIEW,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.SUPPORT_VIEW,
    PERMISSIONS.SUPPORT_MANAGE,
    PERMISSIONS.CHATBOT_MANAGE,
    PERMISSIONS.REVIEWS_MODERATE,
    PERMISSIONS.REFUNDS_VIEW,
  ],
  CUSTOMER: [],
};

export const STAFF_ROLES = ["SUPER_ADMIN", "ADMIN", "INVENTORY_MANAGER", "ORDER_MANAGER", "CUSTOMER_SUPPORT"] as const;

export function isStaffRole(role: string): boolean {
  return role !== "CUSTOMER";
}

export function rolePermissions(role: string): PermissionKey[] {
  return ROLE_PERMISSIONS[role] ?? [];
}
