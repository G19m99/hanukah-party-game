import { expect, test } from "vitest";
import { createFlipSender } from "./flipSender";

/** A stand-in for the flip mutation that only answers when told to. */
function slowServer() {
  const sent: number[] = [];
  const waiting: Array<{ resolve: (r: string) => void; reject: (e: Error) => void }> = [];
  const send = (n: number) =>
    new Promise<string>((resolve, reject) => {
      sent.push(n);
      waiting.push({ resolve, reject });
    });
  return {
    sent,
    send,
    answer: (r: string) => waiting.shift()!.resolve(r),
    fail: () => waiting.shift()!.reject(new Error("offline")),
  };
}

test("sends a card and hands back the game's answer", async () => {
  const server = slowServer();
  const sender = createFlipSender(server.send);
  const flipping = sender.flip(4);
  server.answer("first");
  expect(await flipping).toEqual({ sent: true, result: "first" });
  expect(server.sent).toEqual([4]);
});

test("a pick made while the last one is still on its way is turned away, not queued", async () => {
  const server = slowServer();
  const sender = createFlipSender(server.send);
  const first = sender.flip(4);
  expect(await sender.flip(9)).toEqual({ sent: false, stillSending: 4 });
  expect(await sender.flip(4)).toEqual({ sent: false, stillSending: 4 });
  server.answer("first");
  await first;
  expect(server.sent).toEqual([4]);
});

test("once the last pick is answered, the next one goes through", async () => {
  const server = slowServer();
  const sender = createFlipSender(server.send);
  const first = sender.flip(4);
  server.answer("first");
  await first;
  const second = sender.flip(9);
  server.answer("match");
  expect(await second).toEqual({ sent: true, result: "match" });
  expect(server.sent).toEqual([4, 9]);
});

test("a pick that fails to send doesn't block the next one", async () => {
  const server = slowServer();
  const sender = createFlipSender(server.send);
  const first = sender.flip(4);
  server.fail();
  await expect(first).rejects.toThrow("offline");
  const second = sender.flip(4);
  server.answer("first");
  expect(await second).toEqual({ sent: true, result: "first" });
});
