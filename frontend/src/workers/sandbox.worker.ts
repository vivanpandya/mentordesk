/**
 * Maximum runtime allotted to user-written scripts inside the browser Web Worker
 * before forced termination prevents UI freeze from infinite loops.
 */
export const SANDBOX_TIMEOUT_MS = 3500;

/**
 * Builds the isolated inline Web Worker script executed inside a dedicated Blob context.
 */
export function buildSandboxWorkerSource(): string {
  return `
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
}
