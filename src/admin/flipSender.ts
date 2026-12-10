export type FlipAttempt<R> = { sent: true; result: R } | { sent: false; stillSending: number };

/**
 * Sends one card flip at a time. When the connection drops, a flip waits until it is back;
 * extra picks made meanwhile are turned away instead of piling up behind it and all landing
 * at once when the connection returns.
 */
export function createFlipSender<R>(send: (cardNumber: number) => Promise<R>) {
  let pending: number | null = null;
  return {
    async flip(cardNumber: number): Promise<FlipAttempt<R>> {
      if (pending !== null) return { sent: false, stillSending: pending };
      pending = cardNumber;
      try {
        return { sent: true, result: await send(cardNumber) };
      } finally {
        pending = null;
      }
    },
  };
}
