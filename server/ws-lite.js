/**
 * Lightweight Zero-Dependency RFC 6455 WebSocket Server for Node.js
 * Compatible with standard Browser WebSocket and TikTok TTMinis.game.connectSocket().
 */

import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function encodeFrame(payloadBuf, opcode = 0x1) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

export class WSClient extends EventEmitter {
  constructor(socket, req) {
    super();
    this.socket = socket;
    this.req = req;
    this.closed = false;
    this._buffer = Buffer.alloc(0);

    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('close', () => this._handleClose());
    socket.on('error', () => this._handleClose());
  }

  _onData(chunk) {
    if (this.closed) return;
    this._buffer = Buffer.concat([this._buffer, chunk]);

    while (this._buffer.length >= 2) {
      const b0 = this._buffer[0];
      const b1 = this._buffer[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this._buffer.length < 4) return;
        payloadLen = this._buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this._buffer.length < 10) return;
        const bigLen = this._buffer.readBigUInt64BE(2);
        if (bigLen > 1024n * 1024n) {
          this.close();
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (this._buffer.length < offset + maskLen + payloadLen) return;

      const maskKey = masked ? this._buffer.subarray(offset, offset + 4) : null;
      offset += maskLen;

      const payload = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        payload[i] = masked
          ? this._buffer[offset + i] ^ maskKey[i & 3]
          : this._buffer[offset + i];
      }

      this._buffer = this._buffer.subarray(offset + payloadLen);

      if (opcode === 0x8) {
        // Close frame
        try {
          this.socket.write(encodeFrame(Buffer.alloc(0), 0x8));
        } catch {}
        this.close();
        return;
      } else if (opcode === 0x9) {
        // Ping -> Pong
        try {
          this.socket.write(encodeFrame(payload, 0xA));
        } catch {}
      } else if (opcode === 0x1) {
        // Text frame
        this.emit('message', payload.toString('utf8'));
      }
    }
  }

  send(text) {
    if (this.closed || !this.socket.writable) return;
    try {
      const buf = Buffer.from(String(text), 'utf8');
      this.socket.write(encodeFrame(buf, 0x1));
    } catch {
      this._handleClose();
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    try {
      this.socket.end();
      this.socket.destroy();
    } catch {}
    this.emit('close');
  }

  _handleClose() {
    if (this.closed) return;
    this.closed = true;
    this.emit('close');
  }
}

export function attachWebSocketServer(httpServer, pathPrefix = '/ws', onConnection) {
  httpServer.on('upgrade', (req, socket) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath !== pathPrefix) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(key + WS_GUID)
      .digest('base64');

    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '\r\n',
    ].join('\r\n');

    socket.write(headers);
    const client = new WSClient(socket, req);
    onConnection(client, req);
  });
}
