import type { FulfillmentType, OrderStatus, PaymentMethod } from "@/generated/prisma/enums";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "En attente de confirmation",
  CONFIRMED: "Confirmée",
  PAYMENT_PENDING: "Paiement en attente",
  PREPARING: "En préparation",
  READY: "Prête",
  OUT_FOR_DELIVERY: "En livraison",
  DELIVERED: "Livrée",
  CANCELLED: "Annulée",
  REFUNDED: "Remboursée",
};

export const STATUS_TONE: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "bg-sun-100 text-ink",
  PAYMENT_PENDING: "bg-sun-100 text-ink",
  CONFIRMED: "bg-mint-100 text-mint-800",
  PREPARING: "bg-orange-100 text-ink",
  READY: "bg-mint-200 text-mint-900",
  OUT_FOR_DELIVERY: "bg-sky-100 text-ink",
  DELIVERED: "bg-mint-700 text-white",
  CANCELLED: "bg-red-100 text-red-900",
  REFUNDED: "bg-grape-100 text-grape-800",
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  MTN_MOMO: "MTN Mobile Money",
  MOOV_MONEY: "Moov Money",
  CARD: "Carte bancaire",
  CASH_ON_DELIVERY: "Paiement à la livraison / au retrait",
};

/** Transitions autorisées : toute autre est refusée par le serveur. */
export function allowedNextStatuses(
  status: OrderStatus,
  fulfillment: FulfillmentType,
  paid: boolean,
): OrderStatus[] {
  switch (status) {
    case "PENDING_CONFIRMATION":
      return ["CONFIRMED", "CANCELLED"];
    case "PAYMENT_PENDING":
      return paid ? ["CONFIRMED", "CANCELLED"] : ["CANCELLED"];
    case "CONFIRMED":
      return ["PREPARING", "CANCELLED"];
    case "PREPARING":
      return ["READY", "CANCELLED"];
    case "READY":
      return fulfillment === "DELIVERY" ? ["OUT_FOR_DELIVERY", "CANCELLED"] : ["DELIVERED", "CANCELLED"];
    case "OUT_FOR_DELIVERY":
      return ["DELIVERED"];
    case "DELIVERED":
      return paid ? ["REFUNDED"] : [];
    case "CANCELLED":
      return paid ? ["REFUNDED"] : [];
    case "REFUNDED":
      return [];
  }
}

/** Ordre d'affichage de la frise de suivi côté client. */
export function trackingSteps(fulfillment: FulfillmentType): OrderStatus[] {
  return fulfillment === "DELIVERY"
    ? ["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"]
    : ["CONFIRMED", "PREPARING", "READY", "DELIVERED"];
}
