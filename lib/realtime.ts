import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";

type BroadcastMessage =
  | {
      type: "yjs-update";
      sender: number;
      update: number[];
    }
  | {
      type: "sync-request";
      sender: number;
      stateVector: number[];
    }
  | {
      type: "sync-response";
      sender: number;
      update: number[];
    }
  | {
      type: "awareness-update";
      sender: number;
      update: number[];
    }
  | {
      type: "awareness-request";
      sender: number;
    };

export class LocalCollabProvider {
  public readonly doc: Y.Doc;
  public readonly awareness: Awareness;
  public readonly roomId: string;
  public readonly channelName: string;

  private readonly persistence: IndexeddbPersistence;
  private readonly channel: BroadcastChannel | null;
  private destroyed = false;
  private syncListeners = new Set<(synced: boolean) => void>();

  constructor(roomId: string, doc: Y.Doc) {
    this.roomId = roomId;
    this.doc = doc;
    this.channelName = `codraft-room-${roomId}`;
    this.awareness = new Awareness(doc);
    this.persistence = new IndexeddbPersistence(this.channelName, doc);

    this.channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(this.channelName)
        : null;

    this.doc.on("update", this.handleDocUpdate);
    this.awareness.on("update", this.handleAwarenessUpdate);

    if (this.channel) {
      this.channel.onmessage = this.handleChannelMessage;
    }

    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", this.handleBeforeUnload);
    }

    this.persistence.whenSynced.then(() => {
      if (this.destroyed) return;
      this.requestPeerSync();
      this.emitSync(true);
    });
  }

  public get whenReady(): Promise<void> {
    return this.persistence.whenSynced.then(() => undefined);
  }

  public onSync(cb: (synced: boolean) => void): () => void {
    this.syncListeners.add(cb);
    if (this.persistence.synced) {
      cb(true);
    }
    return () => {
      this.syncListeners.delete(cb);
    };
  }

  private emitSync(synced: boolean) {
    this.syncListeners.forEach((cb) => cb(synced));
  }

  private requestPeerSync() {
    if (!this.channel || this.destroyed) return;
    const stateVector = Y.encodeStateVector(this.doc);
    const syncMsg: BroadcastMessage = {
      type: "sync-request",
      sender: this.doc.clientID,
      stateVector: Array.from(stateVector),
    };
    this.channel.postMessage(syncMsg);

    const awarenessReq: BroadcastMessage = {
      type: "awareness-request",
      sender: this.doc.clientID,
    };
    this.channel.postMessage(awarenessReq);
  }

  private handleDocUpdate = (update: Uint8Array, origin: unknown) => {
    if (this.destroyed || !this.channel) return;
    if (origin === "broadcast" || origin === this.persistence) return;

    const msg: BroadcastMessage = {
      type: "yjs-update",
      sender: this.doc.clientID,
      update: Array.from(update),
    };
    this.channel.postMessage(msg);
  };

  private handleAwarenessUpdate = (
    {
      added,
      updated,
      removed,
    }: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown
  ) => {
    if (this.destroyed || !this.channel || origin === "broadcast") return;

    const changedClients = added.concat(updated, removed);
    if (changedClients.length === 0) return;

    const encoded = encodeAwarenessUpdate(this.awareness, changedClients);
    const msg: BroadcastMessage = {
      type: "awareness-update",
      sender: this.doc.clientID,
      update: Array.from(encoded),
    };
    this.channel.postMessage(msg);
  };

  private handleChannelMessage = (event: MessageEvent<BroadcastMessage>) => {
    if (this.destroyed) return;
    const msg = event.data;
    if (!msg || msg.sender === this.doc.clientID) return;

    switch (msg.type) {
      case "yjs-update":
      case "sync-response": {
        Y.applyUpdate(this.doc, new Uint8Array(msg.update), "broadcast");
        break;
      }
      case "sync-request": {
        const diff = Y.encodeStateAsUpdate(
          this.doc,
          new Uint8Array(msg.stateVector)
        );
        if (diff.byteLength > 2 && this.channel) {
          const response: BroadcastMessage = {
            type: "sync-response",
            sender: this.doc.clientID,
            update: Array.from(diff),
          };
          this.channel.postMessage(response);
        }
        break;
      }
      case "awareness-update": {
        applyAwarenessUpdate(
          this.awareness,
          new Uint8Array(msg.update),
          "broadcast"
        );
        break;
      }
      case "awareness-request": {
        if (!this.channel) return;
        const clients = Array.from(this.awareness.getStates().keys());
        if (clients.length > 0) {
          const encoded = encodeAwarenessUpdate(this.awareness, clients);
          const response: BroadcastMessage = {
            type: "awareness-update",
            sender: this.doc.clientID,
            update: Array.from(encoded),
          };
          this.channel.postMessage(response);
        }
        break;
      }
    }
  };

  private handleBeforeUnload = () => {
    removeAwarenessStates(this.awareness, [this.doc.clientID], "local");
  };

  public destroy() {
    if (this.destroyed) return;
    this.destroyed = true;

    removeAwarenessStates(this.awareness, [this.doc.clientID], "local");

    if (typeof window !== "undefined") {
      window.removeEventListener("beforeunload", this.handleBeforeUnload);
    }

    this.doc.off("update", this.handleDocUpdate);
    this.awareness.off("update", this.handleAwarenessUpdate);

    if (this.channel) {
      this.channel.onmessage = null;
      this.channel.close();
    }

    this.awareness.destroy();
    void this.persistence.destroy();
    this.syncListeners.clear();
  }
}
