import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareExecutableCode, runJsTsInSandbox } from '@/lib/sandbox';
import { buildSandboxWorkerSource, SANDBOX_TIMEOUT_MS } from '@/workers/sandbox.worker';

describe('Code Execution Sandbox & Web Worker Runner (Unit)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('transpiles TypeScript via Sucrase and strips top-level exports cleanly', () => {
    const tsSource = `
      export interface Pair { left: number; right: number; }
      export const add = (p: Pair): number => p.left + p.right;
      console.log(add({ left: 2, right: 5 }));
    `;
    const output = prepareExecutableCode(tsSource, 'typescript');
    expect(output).not.toContain('interface Pair');
    expect(output).not.toMatch(/^\s*export\s+/m);
    expect(output).toContain('const add = (p) => p.left + p.right');
  });

  it('builds a Web Worker source supporting console capture and async done event', () => {
    const src = buildSandboxWorkerSource();
    expect(src).toContain('AsyncFunction');
    expect(src).toContain("self.postMessage({ type: 'done' })");
  });

  it('returns immediate syntax/transpile errors without launching a worker', async () => {
    const res = await runJsTsInSandbox('const x: = ;', 'typescript');
    expect(res.timedOut).toBe(false);
    expect(res.error).toBeTruthy();
    expect(res.logs[0]?.level).toBe('error');
  });

  it('captures worker log events and cleanly terminates infinite loops after timeout', async () => {
    vi.useFakeTimers();

    class MockWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: ((event: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn(() => {
        this.onmessage?.({
          data: {
            type: 'log',
            entry: { level: 'log', text: 'Booting sandbox check', timestamp: 1234 },
          },
        } as MessageEvent);
      });
    }

    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;

    vi.stubGlobal('Worker', MockWorker);
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue('blob:mock-worker'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });

    try {

    const received: string[] = [];
    const runPromise = runJsTsInSandbox('while(true) {}', 'javascript', (entry) => {
      received.push(entry.text);
    });

    await vi.advanceTimersByTimeAsync(SANDBOX_TIMEOUT_MS + 25);
    const result = await runPromise;

    expect(result.timedOut).toBe(true);
    expect(result.error).toMatch(/timed out/i);
    expect(received).toContain('Booting sandbox check');
    } finally {
      if (origCreateObjectUrl) {
        Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: origCreateObjectUrl });
      }
      if (origRevokeObjectUrl) {
        Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: origRevokeObjectUrl });
      }
    }
  });
});
