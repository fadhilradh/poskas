// Pratinjau web app kasir: expo-sqlite di browser butuh SharedArrayBuffer, yang hanya ada
// bila halaman dikirim dengan header COOP/COEP. Dev server Expo tidak menambahkannya ke
// halaman HTML, jadi proxy kecil ini meneruskan semua request (termasuk websocket HMR)
// dan menambahkan kedua header itu. Pakai: `pnpm web` lalu buka http://localhost:8090
import http from 'node:http';
import net from 'node:net';

const TARGET_PORT = Number(process.env.EXPO_PORT ?? 8082);
const PORT = Number(process.env.PREVIEW_PORT ?? 8090);

const server = http.createServer((req, res) => {
  const upstream = http.request(
    { host: '127.0.0.1', port: TARGET_PORT, path: req.url, method: req.method, headers: req.headers },
    (up) => {
      res.writeHead(up.statusCode ?? 502, {
        ...up.headers,
        'cross-origin-embedder-policy': 'credentialless',
        'cross-origin-opener-policy': 'same-origin',
      });
      up.pipe(res);
    }
  );
  upstream.on('error', () => {
    res.writeHead(502).end('Dev server Expo belum jalan.');
  });
  req.pipe(upstream);
});

server.on('upgrade', (req, socket, head) => {
  const up = net.connect(TARGET_PORT, '127.0.0.1', () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    up.write(lines.join('\r\n') + '\r\n\r\n');
    if (head?.length) up.write(head);
    up.pipe(socket).pipe(up);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});

server.listen(PORT, () => console.log(`Pratinjau web: http://localhost:${PORT}`));
