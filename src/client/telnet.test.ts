import assert from "node:assert/strict";
import test from "node:test";
import { encodeLine, IAC, TELOPT, TelnetFilter } from "./telnet.js";

const bytes = (...xs: (number | string)[]) =>
  Uint8Array.from(xs.flatMap((x) => (typeof x === "string" ? [...new TextEncoder().encode(x)] : [x])));
const text = (u: Uint8Array) => new TextDecoder().decode(u);

test("passes plain text through", () => {
  const f = new TelnetFilter();
  assert.equal(text(f.feed(bytes("Hello\r\n")).data), "Hello\r\n");
});

test("strips negotiation and reports server echo", () => {
  const f = new TelnetFilter();
  const on = f.feed(bytes("Password: ", 0xff, 0xfb, 0x01));
  assert.equal(text(on.data), "Password: ");
  assert.equal(on.serverEcho, true);
  const off = f.feed(bytes(0xff, 0xfc, 0x01, "\r\nWelcome"));
  assert.equal(text(off.data), "\r\nWelcome");
  assert.equal(off.serverEcho, false);
});

test("handles sequences split across chunks and subnegotiation", () => {
  const f = new TelnetFilter();
  assert.equal(text(f.feed(bytes("a", 0xff)).data), "a");
  const r = f.feed(bytes(0xfb, 0x01, "b", 0xff, 0xfa, 0x18, 0x01, 0xff, 0xf0, "c"));
  assert.equal(text(r.data), "bc");
  assert.equal(r.serverEcho, true);
  assert.equal(f.feed(bytes(0xff, 0xff)).data[0], 0xff);
});

test("encodeLine appends CRLF as UTF-8", () => {
  assert.deepEqual([...encodeLine("hi")], [0x68, 0x69, 0x0d, 0x0a]);
});

test("negotiates GMCP and NAWS when enabled", () => {
  const replies: number[][] = [];
  const f = new TelnetFilter({
    write: (u) => replies.push([...u]),
    policy: {
      negotiate: true,
      gmcp: { client: "playpowermud", version: "0.1.0", supports: ["Char 1", "Room 1"] },
      naws: { width: 80, height: 24 },
      ttype: "PLAYPOWERMUD",
    },
  });
  const chunk = f.feed(bytes(IAC, 0xfb, TELOPT.GMCP, IAC, 0xfd, TELOPT.NAWS));
  assert.equal(chunk.gmcpOffered, true);
  assert.equal(chunk.nawsOffered, true);
  assert.equal(f.gmcpWasOffered, true);
  assert.equal(f.nawsWasOffered, true);
  assert.ok(replies.some((r) => r[0] === IAC && r[1] === 0xfd && r[2] === TELOPT.GMCP));
  assert.ok(replies.some((r) => r[0] === IAC && r[1] === 0xfb && r[2] === TELOPT.NAWS));
  assert.ok(f.gmcpEnabled);
  assert.ok(f.nawsEnabled);
});

test("passive mode still strips WILL GMCP without replying", () => {
  const replies: number[][] = [];
  const f = new TelnetFilter({ write: (u) => replies.push([...u]) });
  f.feed(bytes(IAC, 0xfb, TELOPT.GMCP));
  assert.equal(replies.length, 0);
  assert.equal(f.gmcpWasOffered, true);
});
