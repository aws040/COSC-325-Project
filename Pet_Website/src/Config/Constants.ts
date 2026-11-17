/** Switches for features that aren't ready for everyone yet. Set them in the project's
 *  .env file (names starting with VITE_), then restart `npm run dev`. */
export const FEATURES = {
  /** Shows the "Assistant" link in the sidebar. See docs/ai-assistant-plan.md. */
  assistant: import.meta.env.VITE_ENABLE_ASSISTANT !== "false",
} as const;
