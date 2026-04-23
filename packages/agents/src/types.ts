import { z } from "zod";
import type { AgentName, ApprovalKind } from "@salvagehire/db";

export type ToolHandler<I, O> = (input: I, ctx: AgentContext) => Promise<O>;

export interface Tool<I = unknown, O = unknown> {
  name: string;
  description: string;
  input_schema: z.ZodSchema<I>;
  /** If set, this tool cannot run without a human approval of the given kind. */
  requiresApproval?: ApprovalKind;
  handler: ToolHandler<I, O>;
}

export interface AgentContext {
  actorId?: string | undefined;
  /** Passed to every tool so it can persist audit trail. */
  log: (entry: {
    agent: AgentName;
    action: string;
    summary: string;
    reasoning?: string;
    citations?: { source: string; snippet: string }[];
    toolInput?: unknown;
    toolOutput?: unknown;
  }) => Promise<string>; // returns activityId
}

export interface AgentDefinition {
  name: AgentName;
  systemPrompt: string;
  tools: Tool[];
}
