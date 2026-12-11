import "server-only";
import { db } from "./db";

export async function getOrderByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  return db.order.findUnique({
    where: { trackingToken: token },
    include: {
      items: { include: { options: true } },
      payments: { orderBy: { createdAt: "desc" } },
      history: { orderBy: { createdAt: "asc" } },
    },
  });
}
