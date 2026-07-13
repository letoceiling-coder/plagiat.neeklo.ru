// @ts-nocheck
export type GenerationV2EventBusMessage = {
  type: string;
  projectId: string;
  payload?: unknown;
  at: string;
};

export interface GenerationV2EventBus {
  publish(channel: string, message: GenerationV2EventBusMessage): Promise<void>;
  subscribe(channel: string, handler: (message: GenerationV2EventBusMessage) => void): Promise<() => void>;
}

/** Phase 0 in-memory stub. TODO(Phase 1): Redis pub/sub. */
export class InMemoryEventBus implements GenerationV2EventBus {
  private handlers = new Map<string, Set<(m: GenerationV2EventBusMessage) => void>>();

  async publish(channel: string, message: GenerationV2EventBusMessage): Promise<void> {
    const set = this.handlers.get(channel);
    if (!set) return;
    for (const h of set) h(message);
  }

  async subscribe(channel: string, handler: (message: GenerationV2EventBusMessage) => void): Promise<() => void> {
    if (!this.handlers.has(channel)) this.handlers.set(channel, new Set());
    this.handlers.get(channel)!.add(handler);
    return () => this.handlers.get(channel)?.delete(handler);
  }
}

export const generationV2EventBus: GenerationV2EventBus = new InMemoryEventBus();
