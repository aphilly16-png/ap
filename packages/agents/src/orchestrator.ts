import Anthropic from "@anthropic-ai/sdk";
import { zodToJsonSchema } from "./util/zodToJsonSchema.js";
import { prisma, AgentName, ApprovalStatus } from "@salvagehire/db";
import type { AgentDefinition, AgentContext, Tool } from "./types.js";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6";
const STRICT_APPROVAL = (process.env.HUMAN_APPROVAL_MODE ?? "strict") === "strict";

export class ApprovalRequired extends Error {
  constructor(public readonly approvalId: string, public readonly toolName: string) {
    super(`Tool "${toolName}" requires human approval (#${approvalId}).`);
  }
}

export interface RunOptions {
  input: string;
  actorId?: string | undefined;
  maxSteps?: number;
}

export interface RunResult {
  text: string;
  activityIds: string[];
  pendingApprovals: string[];
}

/**
 * Runs an agent loop with tool use. Every tool call is logged via AgentContext.log
 * and irreversible tools are gated through packages/agents/src/approvals.
 */
export async function runAgent(agent: AgentDefinition, opts: RunOptions): Promise<RunResult> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const activityIds: string[] = [];
  const pendingApprovals: string[] = [];

  const ctx: AgentContext = {
    actorId: opts.actorId,
    log: async (entry) => {
      const row = await prisma.agentActivity.create({
        data: {
          agent: entry.agent,
          action: entry.action,
          summary: entry.summary,
          reasoning: entry.reasoning ?? null,
          citations: (entry.citations ?? []) as unknown as object,
          toolInput: (entry.toolInput ?? null) as unknown as object,
          toolOutput: (entry.toolOutput ?? null) as unknown as object,
          actorId: opts.actorId ?? null,
        },
      });
      activityIds.push(row.id);
      return row.id;
    },
  };

  const toolMap = new Map<string, Tool>(agent.tools.map((t) => [t.name, t]));

  const anthropicTools = agent.tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: zodToJsonSchema(t.input_schema),
  }));

  const messages: Anthropic.MessageParam[] = [{ role: "user", content: opts.input }];
  const maxSteps = opts.maxSteps ?? 8;
  let finalText = "";

  for (let step = 0; step < maxSteps; step++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 2048,
      system: agent.systemPrompt,
      tools: anthropicTools,
      messages,
    });

    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason !== "tool_use") {
      finalText = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n");
      break;
    }

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      const tool = toolMap.get(block.name);
      if (!tool) {
        toolResults.push({ type: "tool_result", tool_use_id: block.id, is_error: true, content: `Unknown tool ${block.name}` });
        continue;
      }

      const parsed = tool.input_schema.safeParse(block.input);
      if (!parsed.success) {
        toolResults.push({ type: "tool_result", tool_use_id: block.id, is_error: true, content: parsed.error.message });
        continue;
      }

      if (STRICT_APPROVAL && tool.requiresApproval) {
        const activityId = await ctx.log({
          agent: agent.name,
          action: tool.name,
          summary: `Queued for approval: ${tool.name}`,
          reasoning: "Gated by HUMAN_APPROVAL_MODE=strict.",
          toolInput: parsed.data,
        });
        const approval = await prisma.approval.create({
          data: { kind: tool.requiresApproval, activityId, status: ApprovalStatus.PENDING },
        });
        pendingApprovals.push(approval.id);
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: `APPROVAL_PENDING id=${approval.id}. A human must approve before this action runs.`,
        });
        continue;
      }

      try {
        const out = await tool.handler(parsed.data, ctx);
        await ctx.log({
          agent: agent.name,
          action: tool.name,
          summary: `Executed ${tool.name}`,
          toolInput: parsed.data,
          toolOutput: out,
        });
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: JSON.stringify(out ?? {}),
        });
      } catch (err) {
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          is_error: true,
          content: err instanceof Error ? err.message : String(err),
        });
      }
    }

    messages.push({ role: "user", content: toolResults });
  }

  return { text: finalText, activityIds, pendingApprovals };
}

export { AgentName };
