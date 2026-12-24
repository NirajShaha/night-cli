type LogLevel = "info" | "warn" | "error";

/** One-line JSON logs: easy for log tools and for `jq` to read. */
export function log(level: LogLevel, msg: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, time: new Date().toISOString(), msg, ...fields });
  if (level === "error") {
    console.error(line);
  } else {
    console.log(line);
  }
}

/** Turn an unknown thrown value into safe, serializable log fields. */
export function serializeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return { message: String(error) };
}
