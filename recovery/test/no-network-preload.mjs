// Preloaded with `node --import` by test/build.test.mjs (it is not a test itself); from quantum-lab/test. Every Node route to the network
// throws, so a build that reached the network by any of them fails loudly. Node's own fetch and http clients ignore the
// HTTP_PROXY family of variables, so closing proxies alone would not stop them. git runs as a child process and is closed
// separately, by GIT_ALLOW_PROTOCOL=none.
import http from 'node:http';
import https from 'node:https';
import http2 from 'node:http2';
import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import dns from 'node:dns';
import { syncBuiltinESMExports } from 'node:module';

const refuse = (what) => () => { throw new Error(`network use refused: ${what}`); };
globalThis.fetch = refuse('fetch');
for (const [name, m] of Object.entries({ http, https })) {
  m.request = refuse(`${name}.request`);
  m.get = refuse(`${name}.get`);
}
http2.connect = refuse('http2.connect');
net.connect = refuse('net.connect');
net.createConnection = refuse('net.createConnection');
net.Socket.prototype.connect = refuse('net.Socket.connect');
tls.connect = refuse('tls.connect');
dgram.createSocket = refuse('dgram.createSocket');
for (const k of ['lookup', 'resolve', 'resolve4', 'resolve6']) dns[k] = refuse(`dns.${k}`);
dns.promises.lookup = refuse('dns.promises.lookup');
syncBuiltinESMExports();
