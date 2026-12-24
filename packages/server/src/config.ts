import { parseEnv } from "./env";

// Parsed once when the server starts: missing/invalid env fails fast with a clear error.
export const env = parseEnv();
