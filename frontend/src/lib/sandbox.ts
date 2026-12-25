import { transform } from 'sucrase';
import { SandboxLogEntry, SandboxResult } from '@/types';
import { buildSandboxWorkerSource, SANDBOX_TIMEOUT_MS } from '@/workers/sandbox.worker';

export type { SandboxLogEntry, SandboxResult } from '@/types';

/**
 * Compiles TypeScript via Sucrase (or keeps JavaScript directly), strips top-level exports,
 * and returns executable code ready for `AsyncFunction` evaluation inside the sandbox worker.
 */
export function prepareExecutableCode(code: string, language: string): string {
  if (language !== 'typescript') {
    return code;
  }

  const transpiled = transform(code, { transforms: ['typescript'] }).code;
  // Strip top-level ES export keywords so pasted module code evaluates within AsyncFunction scope.
  return transpiled.replace(
    /^\s*export\s+(?=(class|function|const|let|var|async|interface|type)\b)/gm,
    ''
  );
}

/**
 * Executes JavaScript or Sucrase-transpiled TypeScript inside an isolated Blob Web Worker
 * with a strict 3.5-second timeout guard against infinite loops.
 */
export function runJsTsInSandbox(
  code: string,
  language: string,
  onLog?: (entry: SandboxLogEntry) => void
): Promise<SandboxResult> {
  return new Promise((resolve) => {
    const start = performance.now();
    const logs: SandboxLogEntry[] = [];

    let executableCode: string;
    try {
      executableCode = prepareExecutableCode(code, language);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TypeScript transpile error';
      resolve({
        logs: [{ level: 'error', text: message, timestamp: Date.now() }],
        durationMs: Math.round(performance.now() - start),
        timedOut: false,
        error: message,
      });
      return;
    }

    const blob = new Blob([buildSandboxWorkerSource()], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    const worker = new Worker(blobUrl);

    let finished = false;
    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
    };

    const timeoutId = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      cleanup();
      const timeoutEntry: SandboxLogEntry = {
        level: 'error',
        text: 'Execution timed out after 3.5 seconds (infinite loop protection).',
        timestamp: Date.now(),
      };
      logs.push(timeoutEntry);
      onLog?.(timeoutEntry);
      resolve({
        logs,
        durationMs: Math.round(performance.now() - start),
        timedOut: true,
        error: timeoutEntry.text,
      });
    }, SANDBOX_TIMEOUT_MS);

    worker.onmessage = (event) => {
      const payload = event.data;
      if (payload.type === 'log') {
        logs.push(payload.entry);
        onLog?.(payload.entry);
      } else if (payload.type === 'error') {
        if (finished) return;
        finished = true;
        window.clearTimeout(timeoutId);
        cleanup();
        const errEntry: SandboxLogEntry = {
          level: 'error',
          text: payload.message,
          timestamp: Date.now(),
        };
        logs.push(errEntry);
        onLog?.(errEntry);
        resolve({
          logs,
          durationMs: Math.round(performance.now() - start),
          timedOut: false,
          error: payload.message,
        });
      } else if (payload.type === 'done') {
        if (finished) return;
        finished = true;
        window.clearTimeout(timeoutId);
        cleanup();
        resolve({
          logs,
          durationMs: Math.round(performance.now() - start),
          timedOut: false,
        });
      }
    };

    worker.onerror = (err) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeoutId);
      cleanup();
      resolve({
        logs,
        durationMs: Math.round(performance.now() - start),
        timedOut: false,
        error: err.message || 'Sandbox worker error',
      });
    };

    worker.postMessage({ code: executableCode });
  });
}
