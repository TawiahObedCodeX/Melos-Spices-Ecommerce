import "server-only";
import { db } from "@/lib/db";
import { verifyTransaction, mapPaystackStatus } from "@/lib/paystack";
import { settlePayment } from "@/lib/orders";
import { fromPesewas } from "@/lib/money";

export async function verifyAndSettlePayment(reference: string) {
  const transaction = await verifyTransaction(reference);
  const status = mapPaystackStatus(transaction.status);

  if (status === "success") {
    // Paystack reports amounts in pesewas (minor units).
    const amount = Number(fromPesewas(transaction.amount));
    return settlePayment(reference, {
      status: "success",
      amount,
      currency: transaction.currency,
      channel: transaction.channel ?? undefined,
      transactionId: String(transaction.id),
      raw: transaction,
    });
  }

  return settlePayment(reference, {
    status,
    currency: transaction.currency,
    channel: transaction.channel ?? undefined,
    transactionId: String(transaction.id),
    raw: transaction,
  });
}

export async function findPaymentByReference(reference: string) {
  return db.payment.findUnique({
    where: { reference },
    include: {
      order: {
        select: {
          id: true,
          orderNumber: true,
          userId: true,
          grandTotal: true,
          status: true,
          customerEmail: true,
        },
      },
    },
  });
}
