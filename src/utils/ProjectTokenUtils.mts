import { getStore } from "#utils/StoreUtils";

export function isProjectToken(value: unknown): value is string {
  return typeof value === "string" && /^m[\w-]{22}$/.test(value);
}

export function getProjectToken(): string {
  const { projectToken } = getStore();
  return isProjectToken(projectToken) ? projectToken : "";
}
