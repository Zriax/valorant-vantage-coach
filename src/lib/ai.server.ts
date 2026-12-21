// Chamada ao modelo de IA pelo gateway do projeto. Só roda no servidor.
import {
  AuthenticationError,
  ConfigurationError,
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";

import type { AiFailure } from "./ai-types";

export const AI_MODEL = "openai/gpt-6-astra";

export type AiTurn = { role: "user" | "assistant"; content: string };
export type AiJsonResult = { ok: true; text: string } | AiFailure;

export function aiConfigured(): boolean {
  return Boolean(process.env["LOVABLE_API_KEY"]);
}

function toFailure(e: unknown): AiFailure {
  if (e instanceof ConfigurationError || e instanceof AuthenticationError) {
    return { ok: false, kind: "not_configured", message: "O serviço de IA não está configurado neste projeto." };
  }
  if (e instanceof PaymentRequiredError) {
    return { ok: false, kind: "no_credits", message: "Os créditos de IA do projeto acabaram. Recarregue para continuar usando a IA." };
  }
  if (e instanceof RateLimitError) {
    return { ok: false, kind: "rate_limited", message: "Muitas solicitações à IA em pouco tempo. Aguarde um minuto e tente de novo." };
  }
  if (e instanceof GatewayError) {
    console.error("[ai] gateway error", e.code, e.httpStatus, e.message);
    return { ok: false, kind: "failed", message: "A IA não conseguiu responder agora. Tente novamente em instantes." };
  }
  console.error("[ai] unexpected error", e);
  return { ok: false, kind: "failed", message: "A IA não conseguiu responder agora. Tente novamente em instantes." };
}

/** Pede uma resposta em JSON que obedece ao esquema informado e devolve o texto completo. */
export async function requestJson(args: {
  instructions: string;
  turns: AiTurn[];
  schemaName: string;
  schema: Record<string, unknown>;
}): Promise<AiJsonResult> {
  if (!aiConfigured()) return { ok: false, kind: "not_configured", message: "O serviço de IA não está configurado neste projeto." };
  try {
    const stream = await streamResponse({
      model: AI_MODEL,
      instructions: args.instructions,
      input: args.turns.map((t) => ({ role: t.role, content: t.content })),
      reasoning: { effort: "low" },
      text: { format: { type: "json_schema", name: args.schemaName, schema: args.schema, strict: true } },
    });
    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    if (!text.trim()) return { ok: false, kind: "failed", message: "A IA devolveu uma resposta vazia. Tente novamente." };
    return { ok: true, text };
  } catch (e) {
    return toFailure(e);
  }
}
