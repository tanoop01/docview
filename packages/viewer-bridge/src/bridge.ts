import {
  ViewerInboundMessage,
  ViewerOutboundMessage,
  InboundMessageType,
  OutboundMessageType,
} from './types';

// Declare possible Flutter WebView globals
declare global {
  interface Window {
    DocViewChannel?: {
      postMessage: (message: string) => void;
    };
    flutter_inappwebview?: {
      callHandler: (handlerName: string, ...args: any[]) => Promise<any>;
    };
  }
}

export type InboundMessageHandler = (msg: ViewerInboundMessage) => void;
export type OutboundMessageHandler = (msg: ViewerOutboundMessage) => void;

/**
 * Communicator used inside the DocView Viewer frontend to listen to Host commands
 * and dispatch viewer events back to the Host (Flutter WebView or parent window/iframe).
 */
export class ViewerBridge {
  private inboundListeners: Set<InboundMessageHandler> = new Set();
  private isDestroyed = false;
  private messageEventListener: (event: MessageEvent) => void;

  constructor() {
    this.messageEventListener = (event: MessageEvent) => {
      if (this.isDestroyed) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data && typeof data === 'object' && 'type' in data) {
          this.notifyInbound(data as ViewerInboundMessage);
        }
      } catch {
        // Ignore non-json or external postMessage traffic
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('message', this.messageEventListener);

      // Expose a direct entry point on window for Flutter or native WebView script injection
      (window as any).__docview_dispatchInbound__ = (jsonStrOrObj: string | ViewerInboundMessage) => {
        try {
          const parsed = typeof jsonStrOrObj === 'string' ? JSON.parse(jsonStrOrObj) : jsonStrOrObj;
          this.notifyInbound(parsed);
        } catch (e) {
          console.error('[DocView Bridge] Failed to parse inbound native message:', e);
        }
      };
    }
  }

  /**
   * Subscribe to inbound commands originating from the Host (Flutter / React iframe)
   */
  public onMessage(handler: InboundMessageHandler): () => void {
    this.inboundListeners.add(handler);
    return () => {
      this.inboundListeners.delete(handler);
    };
  }

  /**
   * Helper to listen to specific inbound message types
   */
  public on(type: InboundMessageType, handler: (payload: any) => void): () => void {
    return this.onMessage((msg) => {
      if (msg.type === type) {
        handler(msg.payload);
      }
    });
  }

  /**
   * Send an outbound event from the Viewer to the Host
   */
  public postMessage(message: ViewerOutboundMessage): void {
    if (typeof window === 'undefined') return;

    const enrichedMessage: ViewerOutboundMessage = {
      ...message,
      timestamp: Date.now(),
    };
    const messageStr = JSON.stringify(enrichedMessage);

    // 1. Check for Flutter JavaScriptChannel (standard webview_flutter)
    if (window.DocViewChannel && typeof window.DocViewChannel.postMessage === 'function') {
      try {
        window.DocViewChannel.postMessage(messageStr);
      } catch (err) {
        console.error('[DocView Bridge] Error posting to Flutter DocViewChannel:', err);
      }
    }

    // 2. Check for flutter_inappwebview
    if (window.flutter_inappwebview && typeof window.flutter_inappwebview.callHandler === 'function') {
      try {
        window.flutter_inappwebview.callHandler('DocViewChannel', enrichedMessage);
      } catch (err) {
        console.error('[DocView Bridge] Error posting to flutter_inappwebview:', err);
      }
    }

    // 3. Post to parent window (if hosted inside an iframe)
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(enrichedMessage, '*');
      } catch (err) {
        console.error('[DocView Bridge] Error posting to parent window:', err);
      }
    }

    // 4. Also post to window opener (if opened in popup)
    if (window.opener && window.opener !== window) {
      try {
        window.opener.postMessage(enrichedMessage, '*');
      } catch {
        // Opener might be closed or blocked
      }
    }
  }

  private notifyInbound(msg: ViewerInboundMessage): void {
    this.inboundListeners.forEach((listener) => {
      try {
        listener(msg);
      } catch (err) {
        console.error('[DocView Bridge] Inbound listener error:', err);
      }
    });
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.inboundListeners.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('message', this.messageEventListener);
      delete (window as any).__docview_dispatchInbound__;
    }
  }
}

/**
 * Host-side bridge helper (used by React SDK to talk to iframe)
 */
export class HostBridge {
  private targetIframe: HTMLIFrameElement | null = null;
  private outboundListeners: Set<OutboundMessageHandler> = new Set();
  private messageEventListener: (event: MessageEvent) => void;

  constructor(iframe?: HTMLIFrameElement | null) {
    if (iframe) this.targetIframe = iframe;

    this.messageEventListener = (event: MessageEvent) => {
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data && typeof data === 'object' && 'type' in data) {
          this.outboundListeners.forEach((listener) => {
            try {
              listener(data as ViewerOutboundMessage);
            } catch (err) {
              console.error('[DocView HostBridge] Listener error:', err);
            }
          });
        }
      } catch {
        // Ignore non-json messages
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('message', this.messageEventListener);
    }
  }

  public setIframe(iframe: HTMLIFrameElement | null): void {
    this.targetIframe = iframe;
  }

  public onMessage(handler: OutboundMessageHandler): () => void {
    this.outboundListeners.add(handler);
    return () => {
      this.outboundListeners.delete(handler);
    };
  }

  public on(type: OutboundMessageType, handler: (payload: any) => void): () => void {
    return this.onMessage((msg) => {
      if (msg.type === type) {
        handler(msg.payload);
      }
    });
  }

  public send(message: ViewerInboundMessage): void {
    if (!this.targetIframe || !this.targetIframe.contentWindow) {
      console.warn('[DocView HostBridge] No target iframe available to send message.');
      return;
    }
    this.targetIframe.contentWindow.postMessage(message, '*');
  }

  public destroy(): void {
    this.outboundListeners.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('message', this.messageEventListener);
    }
  }
}

