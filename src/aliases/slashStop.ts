/** True for the client `/stop` command (cancel delayed aliases and queued sends). */
export function isSlashStopLine(text: string): boolean {
  return text.trim().toLowerCase() === "/stop";
}
