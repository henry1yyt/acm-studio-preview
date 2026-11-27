import { ApiError } from "../api/client";
import { now } from "./data";

export type PreviewResult = { data: unknown; meta?: unknown };
export type Draft = Record<string, unknown>;

export function ok<T>(data: T, meta?: unknown): PreviewResult {
  return meta === undefined ? { data: structuredClone(data) } : { data: structuredClone(data), meta };
}

export function page<T>(rows: T[], query: URLSearchParams, size = 20) {
  const limit = Math.max(1, Number(query.get("size")) || size);
  const current = Math.max(1, Number(query.get("page")) || 1);
  return {
    ...ok(rows.slice((current - 1) * limit, current * limit)),
    meta: { page: current, size: limit, total: rows.length },
  };
}

export function search(query: URLSearchParams, ...fields: string[]) {
  return fields.join(" ").toLowerCase().includes((query.get("q") || "").trim().toLowerCase());
}

export const str = (value: unknown) => (typeof value === "string" ? value : "");
export const nextId = (rows: { id: number }[]) => Math.max(0, ...rows.map((row) => row.id)) + 1;

export function find<T extends { id: number }>(rows: T[], id: string | number | undefined): T {
  const item = rows.find((row) => row.id === Number(id));
  if (!item) throw new ApiError("找不到这条记录。", 404);
  return item;
}

export function change<T extends { version: number; updated_at: number }>(row: T, fields: Partial<T>) {
  return Object.assign(row, fields, { version: row.version + 1, updated_at: now() });
}

export function unavailable(message = "当前站点暂不支持此操作。"): never {
  throw new ApiError(message, 501);
}
