import { describe, expect, it } from "vitest";
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  STAFF_ROLES,
  isStaffRole,
  rolePermissions,
} from "@/lib/auth/permissions";
import { canTransition, customerCanCancel } from "@/lib/orders";

describe("role permissions", () => {
  it("grants every permission to administrators", () => {
    expect(rolePermissions("SUPER_ADMIN")).toEqual(ALL_PERMISSIONS);
    expect(rolePermissions("ADMIN")).toEqual(ALL_PERMISSIONS);
  });

  it("gives customers no staff permissions", () => {
    expect(rolePermissions("CUSTOMER")).toEqual([]);
  });

  it("limits inventory managers to catalogue, stock and reporting", () => {
    const permissions = rolePermissions("INVENTORY_MANAGER");
    expect(permissions).toContain(PERMISSIONS.INVENTORY_MANAGE);
    expect(permissions).not.toContain(PERMISSIONS.REFUNDS_MANAGE);
    expect(permissions).not.toContain(PERMISSIONS.STAFF_MANAGE);
    expect(permissions).not.toContain(PERMISSIONS.SETTINGS_MANAGE);
  });

  it("lets order managers refund but not manage staff or settings", () => {
    const permissions = rolePermissions("ORDER_MANAGER");
    expect(permissions).toContain(PERMISSIONS.REFUNDS_MANAGE);
    expect(permissions).toContain(PERMISSIONS.ORDERS_CANCEL);
    expect(permissions).not.toContain(PERMISSIONS.STAFF_MANAGE);
    expect(permissions).not.toContain(PERMISSIONS.SETTINGS_MANAGE);
  });

  it("returns no permissions for unknown roles", () => {
    expect(rolePermissions("NOT_A_ROLE")).toEqual([]);
    expect(rolePermissions("")).toEqual([]);
  });

  it("identifies staff roles", () => {
    for (const role of STAFF_ROLES) expect(isStaffRole(role)).toBe(true);
    expect(isStaffRole("CUSTOMER")).toBe(false);
    expect(isStaffRole("unknown")).toBe(true);
  });

  it("keeps the role map free of duplicates", () => {
    for (const permissions of Object.values(ROLE_PERMISSIONS)) {
      expect(new Set(permissions).size).toBe(permissions.length);
    }
  });
});

describe("order status transitions", () => {
  it("allows the forward fulfilment path", () => {
    expect(canTransition("PAID", "CONFIRMED")).toBe(true);
    expect(canTransition("CONFIRMED", "PROCESSING")).toBe(true);
    expect(canTransition("PROCESSING", "PACKED")).toBe(true);
    expect(canTransition("PACKED", "SHIPPED")).toBe(true);
    expect(canTransition("SHIPPED", "OUT_FOR_DELIVERY")).toBe(true);
    expect(canTransition("OUT_FOR_DELIVERY", "DELIVERED")).toBe(true);
  });

  it("rejects skipping or moving backwards", () => {
    expect(canTransition("PAID", "SHIPPED")).toBe(false);
    expect(canTransition("DELIVERED", "PROCESSING")).toBe(false);
    expect(canTransition("REFUNDED", "PAID")).toBe(false);
  });

  it("treats terminal states as terminal", () => {
    expect(canTransition("CANCELLED", "PAID")).toBe(false);
    expect(canTransition("REFUNDED", "CONFIRMED")).toBe(false);
  });
});

describe("customer cancellation window", () => {
  it("allows cancellation before packing", () => {
    for (const status of ["PENDING_PAYMENT", "PAID", "CONFIRMED", "PROCESSING"]) {
      expect(customerCanCancel(status)).toBe(true);
    }
  });

  it("blocks cancellation once packed, shipped or delivered", () => {
    for (const status of ["PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"]) {
      expect(customerCanCancel(status)).toBe(false);
    }
  });
});
