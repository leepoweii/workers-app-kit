export type Status = "passed" | "failed" | "missing";
export const STATUS: Record<Status, { label: string; variant: "success" | "error" | "warning" }> = {
  passed: { label: "通過", variant: "success" },
  failed: { label: "失敗", variant: "error" },
  missing: { label: "未跑", variant: "warning" },
};
