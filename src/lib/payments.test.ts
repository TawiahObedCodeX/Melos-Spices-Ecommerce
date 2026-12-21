import { describe, expect, it, vi, beforeEach } from "vitest";

const settlePayment = vi.fn();
const verifyTransaction = vi.fn();
const mapPaystackStatus = vi.fn();
const fromPesewas = vi.fn((v: number) => (v / 100).toFixed(2));

vi.mock("@/lib/db", () => ({
  db: { orm: { public: { Payment: { where: vi.fn() } } } },
}));
vi.mock("@/lib/orders", () => ({ settlePayment }));
vi.mock("@/lib/paystack", () => ({ verifyTransaction, mapPaystackStatus }));
vi.mock("@/lib/money", () => ({ fromPesewas }));

describe("verifyAndSettlePayment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("passes verified Paystack amount/currency to settlement (idempotent path)", async () => {
    verifyTransaction.mockResolvedValue({
      status: "success",
      amount: 2599,
      currency: "GHS",
      channel: "card",
      id: 12345,
    });
    mapPaystackStatus.mockReturnValue("success");
    settlePayment.mockResolvedValue({
      alreadyProcessed: false,
      orderId: "o1",
      orderNumber: "MLS-1",
    });

    const { verifyAndSettlePayment } = await import("./payments");
    const result = await verifyAndSettlePayment("ref_123");

    expect(verifyTransaction).toHaveBeenCalledWith("ref_123");
    expect(fromPesewas).toHaveBeenCalledWith(2599);
    expect(settlePayment).toHaveBeenCalledWith("ref_123", {
      status: "success",
      amount: 25.99,
      currency: "GHS",
      channel: "card",
      transactionId: "12345",
      raw: expect.any(Object),
    });
    expect(result.orderNumber).toBe("MLS-1");
  });

  it("marks non-success provider status as failed/pending without trusting amount success", async () => {
    verifyTransaction.mockResolvedValue({
      status: "failed",
      amount: 2599,
      currency: "GHS",
      channel: "mobile_money",
      id: 999,
    });
    mapPaystackStatus.mockReturnValue("failed");
    settlePayment.mockResolvedValue({
      alreadyProcessed: false,
      orderId: "o1",
      orderNumber: "MLS-1",
    });

    const { verifyAndSettlePayment } = await import("./payments");
    await verifyAndSettlePayment("ref_fail");

    expect(settlePayment).toHaveBeenCalledWith(
      "ref_fail",
      expect.objectContaining({
        status: "failed",
        currency: "GHS",
        transactionId: "999",
      }),
    );
    const firstCall = settlePayment.mock.calls[0];
    expect(firstCall).toBeDefined();
    expect((firstCall as unknown[])[1]).not.toHaveProperty("amount");
  });
});
