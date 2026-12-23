import { getStore } from "#utils/StoreUtils";

export function isProjectToken(value: unknown): value is string {
  return typeof value === "string" && /^(bm_[a-f0-9]{48}|[\w-]+\.[\w-]+\.[\w-]+)$/.test(value);
}

export function getProjectToken(): string {
  const { projectToken } = getStore();
  return isProjectToken(projectToken) ? projectToken : "";
}
