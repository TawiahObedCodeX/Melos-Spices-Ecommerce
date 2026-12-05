import { expect, test } from "@playwright/test";

test.describe("public API", () => {
  test("shipping options are returned server-side for a Ghana region", async ({ request }) => {
    const response = await request.get("/api/shipping?region=Greater%20Accra");
    expect(response.ok()).toBeTruthy();
    const body = (await response.json()) as {
      region: string;
      options: Array<{ name: string; price: string; isPickup: boolean }>;
    };
    expect(body.region).toBe("Greater Accra");
    expect(body.options.length).toBeGreaterThan(0);
    expect(body.options.some((option) => option.isPickup)).toBe(true);
    for (const option of body.options) {
      expect(Number(option.price)).toBeGreaterThanOrEqual(0);
    }
  });

  test("shipping rejects a region outside Ghana", async ({ request }) => {
    const response = await request.get("/api/shipping?region=Lagos");
    expect(response.status()).toBe(422);
  });

  test("chatbot answers with a grounded fallback response", async ({ request }) => {
    const response = await request.post("/api/chatbot", {
      data: { message: "Do you sell cinnamon?" },
      headers: { Origin: "http://localhost:3000" },
    });
    expect(response.ok()).toBeTruthy();
    const body = (await response.json()) as { ok: boolean; reply?: string; conversationId?: string };
    expect(body.ok).toBe(true);
    expect(typeof body.reply).toBe("string");
    expect(body.reply?.length ?? 0).toBeGreaterThan(0);
    expect(body.conversationId).toBeTruthy();
  });

  test("cart endpoint reports an empty guest cart and server-reprices", async ({ request }) => {
    const response = await request.get("/api/cart");
    expect(response.ok()).toBeTruthy();
    const body = (await response.json()) as {
      cart: { items: unknown[]; subtotal: string };
    };
    expect(Array.isArray(body.cart.items)).toBe(true);
    expect(body.cart.items).toHaveLength(0);
    expect(Number(body.cart.subtotal)).toBe(0);
  });

  test("newsletter endpoint validates the email", async ({ request }) => {
    const response = await request.post("/api/newsletter", {
      data: { email: "not-an-email" },
      headers: { Origin: "http://localhost:3000" },
    });
    expect(response.status()).toBe(422);
  });
});
