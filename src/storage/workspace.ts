import { homedir } from "node:os";
import { join, resolve } from "node:path";

let workspace = join(homedir(), ".openclaw", "workspace");

export function configureWorkspace(value?: string) {
  const fallback = join(process.env.OPENCLAW_STATE_DIR || join(homedir(), ".openclaw"), "workspace");
  workspace = resolve((value?.trim() || fallback).replace(/^~(?=[/\\]|$)/, homedir()));
}

export function workspaceFile(name: string) {
  return join(workspace, name);
}
