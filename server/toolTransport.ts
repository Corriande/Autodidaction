import { beginDispatch, observeUsage } from './usage';
import { z } from 'zod';
import type { GoogleGenAI, Interactions } from '@google/genai';
import type { ToolCall, ToolStep as Step } from '../src/tutor/tools';

type Send = (body: Record<string, unknown>, signal: AbortSignal) => Promise<Response>;
export type ResponseEvent = { type: string; delta?: string; [key: string]: unknown };

const id = z.string().min(1).max(256);
const functionCall = z
  .object({
    type: z.literal('function_call'),
    call_id: id,
    name: id,
    arguments: z.string().max(64_000),
    status: z.literal('completed').optional(),
    namespace: z.literal('autodidaction').optional(),
  })
  .passthrough();
const outputItem = z.object({ type: z.string() }).passthrough();

function check(valid: unknown): asserts valid {
  if (!valid) throw new SyntaxError('Invalid or incomplete provider turn.');
}

/** Enforce the decoded response budget even without a trustworthy Content-Length. */
export async function readBoundedText(response: Response, maxBytes = 2_000_000) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '',
    total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      total += value.byteLength;
      check(total <= maxBytes);
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

// Keep opaque model history (including reasoning signatures) inside this single
// adapter turn. No hosted conversation ID or vendor objects enter the transcript.
export function responsesStep(
  base: { input: unknown[] },
  delegated: boolean,
  send: (
    body: Record<string, unknown>,
    signal: AbortSignal,
    observe: (event: ResponseEvent) => void,
  ) => Promise<string>,
): Step {
  const input = [...base.input];
  return async (tools, results, signal) => {
    input.push(
      ...results.map((r) => ({
        type: 'function_call_output',
        call_id: r.id,
        output: JSON.stringify(r.output),
      })),
    );
    const functions = tools.map((t) => ({ ...t, type: 'function', strict: false }));
    const declarations = delegated
      ? [
          {
            type: 'namespace',
            name: 'autodidaction',
            description: 'AutoDidaction learning tools',
            tools: functions,
          },
        ]
      : functions;
    const body = { ...base, input, ...(tools.length ? { tools: declarations } : {}) };
    const partial = new Map<number, string>();
    const done = new Map<number, z.infer<typeof outputItem>>();
    let output: z.infer<typeof outputItem>[] | undefined;
    const text = await send(body, signal, (event) => {
      // Do not release calls on argument deltas, argument completion, or even
      // item completion. The enclosing response must finish successfully.
      if (event.type === 'response.completed') {
        observeUsage(event.response);
        const completed = z
          .object({
            status: z.literal('completed').optional(),
            output: z.array(outputItem).max(64).optional(),
          })
          .optional()
          .parse(event.response);
        output = completed?.output;
        return;
      }
      if (
        ![
          'response.output_item.added',
          'response.output_item.done',
          'response.function_call_arguments.delta',
          'response.function_call_arguments.done',
        ].includes(event.type)
      )
        return;
      const i = z.number().int().min(0).max(63).parse(event.output_index);
      if (event.type === 'response.output_item.added') {
        const item = outputItem.parse(event.item);
        if (item.type === 'function_call') partial.set(i, '');
      } else if (event.type === 'response.function_call_arguments.delta') {
        const args = (partial.get(i) ?? '') + z.string().parse(event.delta);
        check(args.length <= 64_000);
        partial.set(i, args);
      } else if (event.type === 'response.function_call_arguments.done') {
        const args = z.string().max(64_000).parse(event.arguments);
        check(!partial.get(i) || partial.get(i) === args);
        partial.set(i, args);
      } else {
        check(!done.has(i));
        done.set(i, outputItem.parse(event.item));
      }
    });
    const items =
      output ??
      Array.from(done.entries())
        .sort(([a], [b]) => a - b)
        .map(([, item]) => item);
    for (const [i, args] of partial) {
      const item = output?.[i] ?? done.get(i);
      check(item?.type === 'function_call' && (!args || item.arguments === args));
    }
    for (const [i, item] of done)
      if (output && item.type === 'function_call') {
        check(
          output[i]?.call_id === item.call_id &&
            output[i].name === item.name &&
            output[i].arguments === item.arguments,
        );
      }
    const calls: ToolCall[] = [];
    for (const item of items) {
      if (item.type === 'function_call') {
        const call = functionCall.parse(item);
        calls.push({ id: call.call_id, name: call.name, arguments: call.arguments });
      } else
        check(item.type === 'reasoning' || (item.type === 'message' && item.role === 'assistant'));
    }
    input.push(...items);
    return { text, calls };
  };
}

const compatibleMessage = z.object({
  content: z.string().nullable().optional(),
  reasoning_content: z.string().max(150_000).optional(),
  tool_calls: z
    .array(
      z.object({
        id,
        type: z.literal('function'),
        function: z.object({ name: id, arguments: z.string().max(64_000) }),
      }),
    )
    .max(16)
    .optional(),
});
const choiceSchema = z.object({
  choices: z
    .array(z.object({ message: compatibleMessage, finish_reason: z.string().nullish() }))
    .min(1),
});
export function compatibleStep(messages: unknown[], send: Send): Step {
  return async (tools, results, signal) => {
    messages.push(
      ...results.map((r) => ({
        role: 'tool',
        tool_call_id: r.id,
        content: JSON.stringify(r.output),
      })),
    );
    const response = await send(
      {
        messages,
        stream: false,
        ...(tools.length ? { tools: tools.map((t) => ({ type: 'function', function: t })) } : {}),
      },
      signal,
    );
    const choice = choiceSchema.parse(observeUsage(JSON.parse(await readBoundedText(response))))
      .choices[0];
    const { message, finish_reason: reason } = choice;
    const calls = (message.tool_calls ?? []).map((c) => ({ id: c.id, ...c.function }));
    check(
      calls.length ? reason === 'tool_calls' : (!reason || reason === 'stop') && !!message.content,
    );
    messages.push({ role: 'assistant', ...message });
    return { text: message.content ?? '', calls };
  };
}

const claudeSchema = z.object({
  content: z.array(z.object({ type: z.string() }).passthrough()).max(64),
  stop_reason: z.string().nullish(),
});
export function claudeStep(messages: unknown[], send: Send): Step {
  return async (tools, results, signal) => {
    if (results.length)
      messages.push({
        role: 'user',
        content: results.map((r) => ({
          type: 'tool_result',
          tool_use_id: r.id,
          is_error: !r.ok,
          content: JSON.stringify(r.output),
        })),
      });
    const response = await send(
      {
        messages,
        ...(tools.length
          ? {
              tools: tools.map((t) => ({
                name: t.name,
                description: t.description,
                input_schema: t.parameters,
              })),
            }
          : {}),
      },
      signal,
    );
    const { content, stop_reason: reason } = claudeSchema.parse(
      observeUsage(JSON.parse(await readBoundedText(response))),
    );
    let text = '';
    const calls: ToolCall[] = [];
    for (const block of content) {
      if (block.type === 'text') text += z.string().parse(block.text);
      else if (block.type === 'tool_use')
        calls.push({ id: id.parse(block.id), name: id.parse(block.name), arguments: block.input });
      else check(block.type === 'thinking' || block.type === 'redacted_thinking');
    }
    check(
      calls.length
        ? reason === 'tool_use'
        : (!reason || reason === 'end_turn' || reason === 'stop_sequence') && !!text,
    );
    messages.push({ role: 'assistant', content });
    return { text, calls };
  };
}

export function geminiStep(
  client: GoogleGenAI,
  model: string,
  instructions: string,
  content: Interactions.Content[],
  timeout: number,
): Step {
  const input: Interactions.Step[] = [{ type: 'user_input', content }];
  return async (tools, results, signal) => {
    for (const r of results)
      input.push({
        type: 'function_result',
        call_id: r.id,
        name: r.name,
        is_error: !r.ok,
        result: [{ type: 'text', text: JSON.stringify(r.output) }],
      });
    beginDispatch();
    const result = await client.interactions.create(
      {
        model,
        store: false,
        system_instruction: instructions,
        ...(tools.length
          ? { input, tools: tools.map((t) => ({ type: 'function' as const, ...t })) }
          : {
              input: content,
              response_format: { type: 'text' as const, mime_type: 'application/json' },
            }),
      },
      { signal, redirect: 'error', timeout_ms: timeout },
    );
    observeUsage(result);
    const steps = result.steps ?? [];
    check(steps.length <= 64 && JSON.stringify(steps).length < 2_000_000);
    const calls = steps
      .filter((s) => s.type === 'function_call')
      .map((s) => ({ id: s.id, name: s.name, arguments: s.arguments }));
    check(
      calls.length
        ? result.status === 'requires_action' || result.status === 'completed'
        : result.status === 'completed' && result.output_text,
    );
    input.push(...steps);
    return { text: result.output_text ?? '', calls };
  };
}
