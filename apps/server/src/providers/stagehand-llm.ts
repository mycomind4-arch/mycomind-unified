import { randomUUID } from 'node:crypto';
import type { ClientLLM } from '@browserbasehq/stagehand';
import { completeOpenRouterChatTurn } from '../ai-provider';

type GenerateParams = Parameters<ClientLLM['generate']>[0];
type GenerateResult = Awaited<ReturnType<ClientLLM['generate']>>;

function asBlocks(content: GenerateParams['messages'][number]['content']) {
  return (Array.isArray(content) ? content : [content]) as Array<Record<string, unknown>>;
}

function imageDataUrl(block: Record<string, unknown>) {
  const data = typeof block.data === 'string' ? block.data : '';
  const mimeType = typeof block.mimeType === 'string' ? block.mimeType : '';
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(data) || !/^image\/(png|jpeg|webp|gif)$/.test(mimeType)) {
    throw new Error('Stagehand supplied an unsupported or malformed image block.');
  }
  return `data:${mimeType};base64,${data.replace(/\s/g, '')}`;
}

export function stagehandMessagesToOpenRouter(messages: GenerateParams['messages']) {
  const converted: Array<Record<string, unknown>> = [];
  for (const message of messages) {
    const content: Array<Record<string, unknown>> = [];
    const toolCalls: Array<Record<string, unknown>> = [];
    const toolResults: Array<Record<string, unknown>> = [];
    for (const block of asBlocks(message.content)) {
      if (block.type === 'text' && typeof block.text === 'string') {
        content.push({ type: 'text', text: block.text });
      } else if (block.type === 'image') {
        content.push({ type: 'image_url', image_url: { url: imageDataUrl(block) } });
      } else if (block.type === 'tool_use') {
        const input = block.input && typeof block.input === 'object' && !Array.isArray(block.input) ? block.input : {};
        toolCalls.push({
          id: typeof block.id === 'string' ? block.id : randomUUID(),
          type: 'function',
          function: { name: String(block.name || ''), arguments: JSON.stringify(input) },
        });
      } else if (block.type === 'tool_result') {
        const resultText = Array.isArray(block.content)
          ? block.content.filter((part: any) => part?.type === 'text' && typeof part.text === 'string').map((part: any) => part.text).join('\n')
          : '';
        toolResults.push({
          role: 'tool',
          tool_call_id: String(block.toolUseId || ''),
          content: [resultText, block.structuredContent ? JSON.stringify(block.structuredContent) : ''].filter(Boolean).join('\n'),
        });
      }
    }
    if (content.length || toolCalls.length) {
      converted.push({
        role: message.role,
        content: content.length ? content : null,
        ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
      });
    }
    converted.push(...toolResults);
  }
  if (!converted.length) throw new Error('Stagehand supplied an empty model conversation.');
  return converted;
}

export function createStagehandLlmCallback(model = process.env.MYCOMIND_STAGEHAND_MODEL?.trim() || 'openai/gpt-4o-mini'): ClientLLM['generate'] {
  return async (params): Promise<GenerateResult> => {
    const request = params as GenerateParams & {
      tools?: Array<{ name: string; title?: string; description?: string; inputSchema: Record<string, unknown> }>;
      toolChoice?: { mode?: 'auto' | 'required' | 'none' };
      responseFormat?: { type: 'text' } | { type: 'json_schema'; name: string; description?: string; schema: unknown };
      temperature?: number;
      stopSequences?: string[];
    };
    const messages = stagehandMessagesToOpenRouter(request.messages);
    const tools = request.tools?.map(tool => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description || tool.title || tool.name,
        parameters: tool.inputSchema,
      },
    }));
    const responseFormat = request.responseFormat?.type === 'json_schema'
      ? {
          type: 'json_schema',
          json_schema: {
            name: request.responseFormat.name,
            ...(request.responseFormat.description ? { description: request.responseFormat.description } : {}),
            schema: request.responseFormat.schema,
            strict: true,
          },
        }
      : undefined;
    const result = await completeOpenRouterChatTurn({
      model,
      messages,
      tools,
      toolChoice: request.toolChoice?.mode,
      responseFormat,
      temperature: request.temperature,
      stop: request.stopSequences,
    });
    const text = typeof result.message.content === 'string'
      ? result.message.content
      : Array.isArray(result.message.content)
        ? result.message.content.filter((part: any) => part?.type === 'text' && typeof part.text === 'string').map((part: any) => part.text).join('\n')
        : '';
    const content: Array<Record<string, unknown>> = text ? [{ type: 'text', text }] : [];
    for (const call of result.message.tool_calls || []) {
      const name = call.function?.name;
      if (!name) continue;
      let input: Record<string, unknown>;
      try {
        const parsed = JSON.parse(call.function?.arguments || '{}');
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
        input = parsed;
      } catch {
        throw new Error('The Stagehand model returned malformed tool-call arguments.');
      }
      content.push({ type: 'tool_use', id: call.id || randomUUID(), name, input });
    }
    if (!content.length) throw new Error('The Stagehand model returned no usable text or tool call.');
    const base = {
      role: 'assistant' as const,
      content,
      ...(result.finishReason ? { stopReason: result.finishReason } : {}),
      ...(result.usage ? { usage: result.usage } : {}),
    };
    if (request.responseFormat?.type === 'json_schema') {
      let structuredContent: unknown;
      try { structuredContent = JSON.parse(text); }
      catch { throw new Error('The Stagehand model did not return valid JSON for its required schema.'); }
      return { ...base, outputFormat: 'json_schema', structuredContent } as GenerateResult;
    }
    return { ...base, outputFormat: 'text' } as GenerateResult;
  };
}
