import type { ClientRuntime } from "./runtime.js";

export type StepWalkOptions = {
  /** Commands to send one at a time (already includes door `pre` if any). */
  commands: string[];
  destinationId: string;
  destinationLabel?: string;
  /** Stop when GameState reports combat (default true). */
  stopOnCombat?: boolean;
  /** Stop when HP% falls below this (default 30). */
  minHpPct?: number;
  sendLine: (line: string) => void;
  onStatus?: (msg: string) => void;
  onDone?: (result: StepWalkResult) => void;
};

export type StepWalkResult =
  | { ok: true; reason: "arrived" }
  | { ok: false; reason: "stopped" | "combat" | "low-hp" | "unexpected-room" | "lost" | "disconnected" | "empty" };

/**
 * Send one mapped step at a time, waiting for the mapper to settle after each command.
 * Stops on combat, low HP, unexpected room, or explicit stop().
 */
export class StepWalker {
  private running = false;
  private abort = false;
  private unsub: (() => void) | null = null;

  constructor(private readonly runtime: ClientRuntime) {}

  get active(): boolean {
    return this.running;
  }

  stop(reason: StepWalkResult["reason"] = "stopped"): void {
    if (!this.running) return;
    this.abort = true;
    this.finish({ ok: false, reason } as StepWalkResult);
  }

  async start(opts: StepWalkOptions): Promise<StepWalkResult> {
    if (this.running) this.stop("stopped");
    const commands = opts.commands.map((c) => c.trim()).filter(Boolean);
    if (!commands.length) return { ok: false, reason: "empty" };

    this.running = true;
    this.abort = false;
    const stopOnCombat = opts.stopOnCombat !== false;
    const minHpPct = opts.minHpPct ?? 30;
    let result: StepWalkResult = { ok: false, reason: "stopped" };

    const waitForMove = (expectedCmd: string, timeoutMs = 12_000): Promise<"moved" | "lost" | "timeout"> => {
      return new Promise((resolve) => {
        let done = false;
        const finish = (v: "moved" | "lost" | "timeout") => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          unsub();
          resolve(v);
        };
        const timer = setTimeout(() => finish("timeout"), timeoutMs);
        const unsub = this.runtime.on((msg) => {
          if (msg.type !== "map") return;
          if (msg.event === "lost") finish("lost");
          else if (msg.event === "moved") finish("moved");
        });
        void expectedCmd;
        this.unsub = () => {
          clearTimeout(timer);
          unsub();
        };
      });
    };

    try {
      for (let i = 0; i < commands.length; i++) {
        if (this.abort) {
          result = { ok: false, reason: "stopped" };
          break;
        }
        const snap = this.runtime.snapshot();
        if (stopOnCombat && snap.inCombat) {
          result = { ok: false, reason: "combat" };
          opts.onStatus?.("Auto-walk stopped: combat.");
          break;
        }
        const hp = snap.vitals?.hp;
        const hpMax = snap.vitals?.hpMax;
        if (hp != null && hpMax && hpMax > 0 && (hp / hpMax) * 100 < minHpPct) {
          result = { ok: false, reason: "low-hp" };
          opts.onStatus?.(`Auto-walk stopped: HP below ${minHpPct}%.`);
          break;
        }

        const cmd = commands[i]!;
        const before = this.runtime.mapper.position;
        opts.onStatus?.(`Auto-walk step ${i + 1}/${commands.length}: ${cmd}`);
        opts.sendLine(cmd);
        const outcome = await waitForMove(cmd);
        if (this.abort) {
          result = { ok: false, reason: "stopped" };
          break;
        }
        if (outcome === "lost") {
          result = { ok: false, reason: "lost" };
          opts.onStatus?.("Auto-walk stopped: position lost.");
          break;
        }
        // Soft check: if we moved somewhere that is not the next expected hop and not the destination, stop.
        const after = this.runtime.mapper.position;
        if (outcome === "moved" && after && after === before && i < commands.length - 1) {
          // Same room after a move command — door fail / hindered; stop rather than spam.
          result = { ok: false, reason: "unexpected-room" };
          opts.onStatus?.("Auto-walk stopped: did not leave the room.");
          break;
        }
        if (after === opts.destinationId) {
          result = { ok: true, reason: "arrived" };
          opts.onStatus?.(`Arrived at ${opts.destinationLabel ?? opts.destinationId}.`);
          break;
        }
      }
      if (this.running && result.reason === "stopped" && this.runtime.mapper.position === opts.destinationId) {
        result = { ok: true, reason: "arrived" };
      }
      if (this.running && result.ok !== true && !this.abort && this.runtime.mapper.position !== opts.destinationId) {
        // Completed loop without arriving
        if (result.reason === "stopped") {
          result = { ok: false, reason: "unexpected-room" };
          opts.onStatus?.("Auto-walk finished without reaching the destination.");
        }
      }
    } finally {
      this.finish(result);
      opts.onDone?.(result);
    }
    return result;
  }

  private finish(_result: StepWalkResult): void {
    this.running = false;
    this.abort = false;
    this.unsub?.();
    this.unsub = null;
  }
}
