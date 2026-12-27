import { randomUUID } from 'node:crypto';
import type { ClientLLM } from '@browserbasehq/stagehand';
import { completeCloudflareWorkersAIChatTurn, completeOpenRouterChatTurn, providerStatus, type CloudflareToolDefinition } from '../ai-provider';
import { completeLiteLLMChatTurn, litellmStatus } from './litellm-gateway';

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

export function stagehandMessagesToCloudflare(messages: GenerateParams['messages']) {
  return stagehandMessagesToOpenRouter(messages).map(message => {
    const parts = Array.isArray(message.content) ? message.content as Array<Record<string, unknown>> : [];
    const content = parts.map(part => {
      if (part.type === 'text' && typeof part.text === 'string') return part.text;
      if (part.type === 'image_url') return '[Screenshot omitted: configured Cloudflare Workers AI model accepts text only; use the accessible DOM context.]';
      return '';
    }).filter(Boolean).join(String.fromCharCode(10));
    return {
      role: String(message.role || 'user'),
      content,
      ...(typeof message.tool_call_id === 'string' ? { tool_call_id: message.tool_call_id } : {}),
      ...(Array.isArray(message.tool_calls) ? { tool_calls: message.tool_calls } : {}),
    };
  });
}

export function createStagehandLlmCallback(): ClientLLM['generate'] {
  return async (params): Promise<GenerateResult> => {
    const request = params as GenerateParams & {
      tools?: Array<{ name: string; title?: string; description?: string; inputSchema: Record<string, unknown> }>;
      toolChoice?: { mode?: 'auto' | 'required' | 'none' };
      responseFormat?: { type: 'text' } | { type: 'json_schema'; name: string; description?: string; schema: unknown };
      temperature?: number;
      stopSequences?: string[];
    };
    const status = providerStatus();
    const preference = (process.env.MYCOMIND_STAGEHAND_PROVIDER || '').trim().toLowerCase();
    const gateway = litellmStatus();
    const useCloudflare = preference === 'cloudflare' || (!preference && status.cloudflareWorkersAI.connected);
    const useOpenRouter = preference === 'openrouter' || (!preference && !useCloudflare && status.openrouter.connected);
    const useLiteLLM = preference === 'litellm' || (!preference && !useCloudflare && !useOpenRouter && gateway.connected);
    const tools = request.tools?.map(tool => ({
      type: 'function' as const,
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

    let message: { content?: string | null | Array<{ type?: string; text?: string }>; tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }> };
    let finishReason: string | undefined;
    let usage: { inputTokens: number; outputTokens: number; totalTokens: number } | undefined;

    if (useCloudflare) {
      if (!status.cloudflareWorkersAI.connected) throw new Error('Connect Cloudflare Workers AI or select another connected Stagehand model provider.');
      const messages = stagehandMessagesToCloudflare(request.messages);
      if (request.responseFormat?.type === 'json_schema') {
        messages.unshift({
          role: 'system',
          content: `Return only valid JSON matching this schema. Do not include markdown fences or extra commentary. Schema name: ${request.responseFormat.name}. Description: ${request.responseFormat.description || ''}. JSON Schema: ${JSON.stringify(request.responseFormat.schema)}`,
        });
      }
      const cloudflareTools = request.toolChoice?.mode === 'none' ? [] : (tools || []) as CloudflareToolDefinition[];
      const result = await completeCloudflareWorkersAIChatTurn(
        messages,
        cloudflareTools,
        cloudflareTools.length && request.toolChoice?.mode === 'required' ? 'required' : 'auto',
      );
      message = result;
    } else if (useLiteLLM) {
      if (!gateway.connected) throw new Error('Connect a LiteLLM gateway in Plugins before selecting it for Stagehand.');
      const result = await completeLiteLLMChatTurn({
        model: process.env.MYCOMIND_STAGEHAND_MODEL?.trim() || gateway.model || undefined,
        messages: stagehandMessagesToOpenRouter(request.messages),
        tools,
        toolChoice: request.toolChoice?.mode,
        responseFormat,
        temperature: request.temperature,
        stop: request.stopSequences,
      });
      message = result.message;
      finishReason = result.finishReason;
      usage = result.usage;
    } else if (useOpenRouter) {
      if (!status.openrouter.connected) throw new Error('Connect OpenRouter, Cloudflare Workers AI or LiteLLM before using Stagehand semantic browser actions.');
      const result = await completeOpenRouterChatTurn({
        model: process.env.MYCOMIND_STAGEHAND_MODEL?.trim() || 'openai/gpt-4o-mini',
        messages: stagehandMessagesToOpenRouter(request.messages),
        tools,
        toolChoice: request.toolChoice?.mode,
        responseFormat,
        temperature: request.temperature,
        stop: request.stopSequences,
      });
      message = result.message;
      finishReason = result.finishReason;
      usage = result.usage;
    } else {
      throw new Error('Connect Cloudflare Workers AI, OpenRouter or LiteLLM before using Stagehand semantic browser actions.');
    }

    const text = typeof message.content === 'string'
      ? message.content
      : Array.isArray(message.content)
        ? message.content.filter(part => part.type === 'text' && typeof part.text === 'string').map(part => part.text || '').join(String.fromCharCode(10))
        : '';
    const content: Array<Record<string, unknown>> = text ? [{ type: 'text', text }] : [];
    for (const call of message.tool_calls || []) {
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
      ...(finishReason ? { stopReason: finishReason } : {}),
      ...(usage ? { usage } : {}),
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
