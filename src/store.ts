// The page's own store, if it lies in one that has it: builds for testing put measurements there.
export interface Store { doc(path: string): { set(data: object): Promise<unknown> } }
let found: Promise<Store | null> | undefined;
export function store(): Promise<Store | null> {
  const host = (window as Window & { claude?: { use?(name: string): Promise<unknown> } }).claude;
  return found ??= Promise.resolve(host?.use?.("db") ?? null).catch(() => null) as Promise<Store | null>;
}
