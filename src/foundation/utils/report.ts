export type ReportLevel = "error" | "warn";

export type ReportSink = (
  scope: string,
  error: unknown,
  level: ReportLevel,
) => void;

const GLOBAL_SINK_KEY = Symbol.for("__base_framework_report_sink__");
type GlobalWithSink = typeof globalThis & {
  [GLOBAL_SINK_KEY]?: ReportSink | null;
};

const globalScope = globalThis as GlobalWithSink;

export function report(
  scope: string,
  error: unknown,
  level: ReportLevel = "error",
): void {
  const sink = globalScope[GLOBAL_SINK_KEY];
  if (sink) {
    try {
      sink(scope, error, level);
      return;
    } catch {}
  }

  if (process.env.NODE_ENV === "production" && typeof window !== "undefined") {
    return;
  }
  console[level](`[${scope}]`, error);
}

export function setReportSink(next: ReportSink): () => void {
  globalScope[GLOBAL_SINK_KEY] = next;
  return () => {
    if (globalScope[GLOBAL_SINK_KEY] === next)
      globalScope[GLOBAL_SINK_KEY] = null;
  };
}
