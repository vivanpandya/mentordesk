import { transform } from 'sucrase';

export interface SandboxLogEntry {
  level: 'log' | 'warn' | 'error' | 'info';
  text: string;
  timestamp: number;
}

export interface SandboxResult {
  logs: SandboxLogEntry[];
  durationMs: number;
  timedOut: boolean;
  error?: string;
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

    let executableCode = code;
    if (language === 'typescript') {
      try {
        executableCode = transform(code, { transforms: ['typescript'] }).code;
        // Strip top-level ES export keywords so pasted module code evaluates within AsyncFunction scope.
        executableCode = executableCode.replace(/^\s*export\s+(?=(class|function|const|let|var|async|interface|type)\b)/gm, '');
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
    }

    const workerSource = `
      const formatArg = (val) => {
        if (typeof val === 'string') return val;
        if (val instanceof Error) return val.stack || val.message;
        try { return JSON.stringify(val); } catch { return String(val); }
      };
      const emit = (level, args) => {
        self.postMessage({
          type: 'log',
          entry: { level, text: args.map(formatArg).join(' '), timestamp: Date.now() }
        });
      };
      const console = {
        log: (...args) => emit('log', args),
        info: (...args) => emit('info', args),
        warn: (...args) => emit('warn', args),
        error: (...args) => emit('error', args),
      };
      self.onmessage = async (event) => {
        try {
          const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
          const fn = new AsyncFunction('console', event.data.code);
          const result = await fn(console);
          if (result !== undefined) {
            emit('info', ['↳ Return value:', result]);
          }
          // Flush short-lived async microtasks and timers before completing execution.
          setTimeout(() => {
            self.postMessage({ type: 'done' });
          }, 450);
        } catch (err) {
          self.postMessage({
            type: 'error',
            message: err && err.message ? err.message : String(err)
          });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: 'application/javascript' });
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
    }, 3500);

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
