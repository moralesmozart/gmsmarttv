// Three small things that hotel TVs from 2020 (Chrome 68) don't have. The build translates new syntax, but it can't add these.
const o = Object as any, a = Array.prototype as any;
if (!o.fromEntries) o.fromEntries = (list: Iterable<[string, unknown]>) => { const x: Record<string, unknown> = {}; for (const [k, v] of list) x[k] = v; return x; };
if (!a.flatMap) Object.defineProperty(a, 'flatMap', { configurable: true, writable: true, value(this: unknown[], f: (x: unknown, i: number, l: unknown[]) => unknown) { return ([] as unknown[]).concat(...this.map(f)); } });
if (typeof (window as any).queueMicrotask !== 'function') (window as any).queueMicrotask = (f: () => void) => { void Promise.resolve().then(f); };
export {};
