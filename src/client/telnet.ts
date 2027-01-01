/**
 * Telnet layer for the browser. Strips IAC from the stream, reports server ECHO
 * (password prompts), and optionally answers negotiation (GMCP / NAWS / TTYPE)
 * when the server offers it. With no write callback, behaviour stays passive —
 * strip only — matching PowerMUD's historical byte path.
 */

export const IAC = 0xff;
const SE = 0xf0;
const SB = 0xfa;
const WILL = 0xfb;
const WONT = 0xfc;
const DO = 0xfd;
const DONT = 0xfe;

export const TELOPT = {
  ECHO: 0x01,
  SGA: 0x03,
  TTYPE: 0x18,
  NAWS: 0x1f,
  GMCP: 0xc9, // 201
} as const;

export const OPT_ECHO = TELOPT.ECHO;

const TTYPE_IS = 0;
const TTYPE_SEND = 1;

type State = "data" | "iac" | "opt" | "sb" | "sb-iac";

export type TelnetPolicy = {
  /**
   * When true and a write callback is set, answer WILL/DO for options we care about.
   * Default false keeps the wire passive (PowerMUD historically needs no replies).
   */
  negotiate?: boolean;
  gmcp?: { client: string; version: string; supports: string[] };
  naws?: { width: number; height: number };
  ttype?: string;
};

export type GmcpMessage = { package: string; data: unknown };

export type TelnetChunk = {
  /** Payload bytes with every IAC sequence removed (`IAC IAC` → one 0xFF). */
  data: Uint8Array;
  /** Set when this chunk carried WILL/WONT ECHO: true = server echoes (hide local input). */
  serverEcho?: boolean;
  /** GMCP messages received in this chunk (only when negotiating). */
  gmcp?: GmcpMessage[];
  /** Server offered GMCP (WILL GMCP) in this chunk. */
  gmcpOffered?: boolean;
  /** Server requested NAWS (DO NAWS) in this chunk. */
  nawsOffered?: boolean;
};

/** Split a GMCP payload `Package.Name {json}` into package and parsed data. */
export function parseGmcpPayload(text: string): GmcpMessage {
  const t = text.trim();
  const sp = t.search(/\s/);
  if (sp < 0) return { package: t, data: undefined };
  const pkg = t.slice(0, sp);
  const body = t.slice(sp + 1).trim();
  if (!body) return { package: pkg, data: undefined };
  try {
    return { package: pkg, data: JSON.parse(body) as unknown };
  } catch {
    return { package: pkg, data: body };
  }
}

function escapeIac(bytes: Uint8Array): Uint8Array {
  let need = false;
  for (const b of bytes) {
    if (b === IAC) {
      need = true;
      break;
    }
  }
  if (!need) return bytes;
  const out = new Uint8Array(bytes.length * 2);
  let n = 0;
  for (const b of bytes) {
    out[n++] = b;
    if (b === IAC) out[n++] = IAC;
  }
  return out.subarray(0, n);
}

export class TelnetFilter {
  private state: State = "data";
  private verb = 0;
  private sbBuf: number[] = [];
  private remote = new Set<number>();
  private local = new Set<number>();
  private policy: TelnetPolicy;
  private write: ((bytes: Uint8Array) => void) | null;

  constructor(opts?: { policy?: TelnetPolicy; write?: (bytes: Uint8Array) => void }) {
    this.policy = opts?.policy ?? { negotiate: false };
    this.write = opts?.write ?? null;
  }

  setPolicy(policy: TelnetPolicy): void {
    this.policy = { ...this.policy, ...policy };
  }

  setNaws(width: number, height: number): void {
    this.policy = {
      ...this.policy,
      naws: {
        width: Math.max(1, Math.min(0xffff, Math.floor(width))),
        height: Math.max(1, Math.min(0xffff, Math.floor(height))),
      },
    };
    if (this.local.has(TELOPT.NAWS)) this.sendNaws();
  }

  get gmcpEnabled(): boolean {
    return this.remote.has(TELOPT.GMCP);
  }

  get nawsEnabled(): boolean {
    return this.local.has(TELOPT.NAWS);
  }

  /** True if the server ever sent WILL GMCP on this connection. */
  gmcpWasOffered = false;
  nawsWasOffered = false;

  feed(bytes: Uint8Array): TelnetChunk {
    const out = new Uint8Array(bytes.length);
    let n = 0;
    let serverEcho: boolean | undefined;
    const gmcp: GmcpMessage[] = [];
    let gmcpOffered = false;
    let nawsOffered = false;

    for (const b of bytes) {
      switch (this.state) {
        case "data":
          if (b === IAC) this.state = "iac";
          else out[n++] = b;
          break;
        case "iac":
          if (b === IAC) {
            out[n++] = IAC;
            this.state = "data";
          } else if (b === WILL || b === WONT || b === DO || b === DONT) {
            this.verb = b;
            this.state = "opt";
          } else if (b === SB) {
            this.sbBuf = [];
            this.state = "sb";
          } else {
            this.state = "data";
          }
          break;
        case "opt": {
          const verb = this.verb;
          const opt = b;
          this.state = "data";
          if (opt === TELOPT.ECHO && (verb === WILL || verb === WONT)) {
            serverEcho = verb === WILL;
          }
          if (opt === TELOPT.GMCP && verb === WILL) {
            this.gmcpWasOffered = true;
            gmcpOffered = true;
          }
          if (opt === TELOPT.NAWS && verb === DO) {
            this.nawsWasOffered = true;
            nawsOffered = true;
          }
          this.negotiate(verb, opt);
          break;
        }
        case "sb":
          if (b === IAC) this.state = "sb-iac";
          else this.sbBuf.push(b);
          break;
        case "sb-iac":
          if (b === IAC) {
            this.sbBuf.push(IAC);
            this.state = "sb";
          } else if (b === SE) {
            this.state = "data";
            const msg = this.subnegotiation(this.sbBuf);
            if (msg) gmcp.push(msg);
            this.sbBuf = [];
          } else {
            this.sbBuf = [];
            this.state = "data";
          }
          break;
      }
    }

    const chunk: TelnetChunk = { data: out.subarray(0, n) };
    if (serverEcho !== undefined) chunk.serverEcho = serverEcho;
    if (gmcp.length) chunk.gmcp = gmcp;
    if (gmcpOffered) chunk.gmcpOffered = true;
    if (nawsOffered) chunk.nawsOffered = true;
    return chunk;
  }

  reset(): void {
    this.state = "data";
    this.verb = 0;
    this.sbBuf = [];
    this.remote.clear();
    this.local.clear();
    this.gmcpWasOffered = false;
    this.nawsWasOffered = false;
  }

  private canNegotiate(): boolean {
    return !!this.policy.negotiate && !!this.write;
  }

  private send(...bytes: number[]): void {
    if (!this.canNegotiate()) return;
    this.write!(Uint8Array.from(bytes));
  }

  private sub(opt: number, payload: Uint8Array): void {
    if (!this.canNegotiate()) return;
    const head = Uint8Array.from([IAC, SB, opt]);
    const body = escapeIac(payload);
    const tail = Uint8Array.from([IAC, SE]);
    const out = new Uint8Array(head.length + body.length + tail.length);
    out.set(head, 0);
    out.set(body, head.length);
    out.set(tail, head.length + body.length);
    this.write!(out);
  }

  private wantRemote(opt: number): boolean {
    if (opt === TELOPT.ECHO) return true;
    if (opt === TELOPT.GMCP) return !!this.policy.gmcp;
    return false;
  }

  private wantLocal(opt: number): boolean {
    if (opt === TELOPT.NAWS) return !!this.policy.naws;
    if (opt === TELOPT.TTYPE) return !!this.policy.ttype;
    return false;
  }

  private negotiate(verb: number, opt: number): void {
    if (!this.canNegotiate()) return;
    if (verb === WILL) {
      if (this.wantRemote(opt)) {
        if (!this.remote.has(opt)) {
          this.remote.add(opt);
          this.send(IAC, DO, opt);
          this.onRemoteEnabled(opt);
        }
      } else if (opt !== TELOPT.ECHO) {
        // ECHO is observed even when passive replies are off; when negotiating,
        // refuse unknown WILL.
        this.send(IAC, DONT, opt);
      } else {
        // Agree to ECHO so password masking stays correct.
        if (!this.remote.has(opt)) {
          this.remote.add(opt);
          this.send(IAC, DO, opt);
        }
      }
    } else if (verb === WONT) {
      if (this.remote.delete(opt) && opt !== TELOPT.ECHO) this.send(IAC, DONT, opt);
    } else if (verb === DO) {
      if (this.wantLocal(opt)) {
        if (!this.local.has(opt)) {
          this.local.add(opt);
          this.send(IAC, WILL, opt);
        }
        if (opt === TELOPT.NAWS) this.sendNaws();
      } else {
        this.send(IAC, WONT, opt);
      }
    } else if (verb === DONT) {
      if (this.local.delete(opt)) this.send(IAC, WONT, opt);
    }
  }

  private onRemoteEnabled(opt: number): void {
    if (opt === TELOPT.GMCP && this.policy.gmcp) {
      const g = this.policy.gmcp;
      this.sendGmcp("Core.Hello", { client: g.client, version: g.version });
      this.sendGmcp("Core.Supports.Set", g.supports);
    }
  }

  sendGmcp(pkg: string, data?: unknown): boolean {
    if (!this.canNegotiate() || !this.gmcpEnabled) return false;
    const body = data === undefined ? pkg : `${pkg} ${JSON.stringify(data)}`;
    this.sub(TELOPT.GMCP, new TextEncoder().encode(body));
    return true;
  }

  private sendNaws(): void {
    const n = this.policy.naws;
    if (!n || !this.canNegotiate()) return;
    const w = Math.max(1, Math.min(0xffff, n.width));
    const h = Math.max(1, Math.min(0xffff, n.height));
    this.sub(TELOPT.NAWS, Uint8Array.from([w >> 8, w & 0xff, h >> 8, h & 0xff]));
  }

  private subnegotiation(buf: number[]): GmcpMessage | null {
    if (!buf.length) return null;
    const opt = buf[0]!;
    const body = Uint8Array.from(buf.slice(1));
    if (opt === TELOPT.GMCP) {
      return parseGmcpPayload(new TextDecoder().decode(body));
    }
    if (opt === TELOPT.TTYPE && body[0] === TTYPE_SEND && this.policy.ttype) {
      const name = new TextEncoder().encode(this.policy.ttype);
      const payload = new Uint8Array(1 + name.length);
      payload[0] = TTYPE_IS;
      payload.set(name, 1);
      this.sub(TELOPT.TTYPE, payload);
    }
    return null;
  }
}

/** One wire line as UTF-8 bytes with CRLF (0xFF cannot occur in UTF-8, so no IAC escaping). */
export function encodeLine(line: string): Uint8Array {
  return new TextEncoder().encode(`${line}\r\n`);
}
