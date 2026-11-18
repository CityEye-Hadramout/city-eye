import type { AgentProvider } from "./types";

/** Used when no AI provider is configured (e.g. LOVABLE_API_KEY missing). Produces no results. */
export const NOT_CONFIGURED_PROVIDER: AgentProvider = {
  name: "none",
  model: null,
  configured: false,
};
