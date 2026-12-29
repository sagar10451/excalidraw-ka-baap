import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const assets = {
  '/': ['index.html', 'text/html'],
  '/styles.css': ['styles.css', 'text/css'],
  '/board.js': ['board.js', 'text/javascript'],
  '/editor.js': ['editor.js', 'text/javascript'],
  '/search.js': ['search.js', 'text/javascript'],
  '/rich-paste.js': ['rich-paste.js', 'text/javascript'],
  '/marked.js': ['marked.js', 'text/javascript'],
};

const port = Number(process.env.PORT ?? 4173);
createServer(async (request, response) => {
  const asset = assets[new URL(request.url, 'http://localhost').pathname];
  if (!asset) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const [file, type] = asset;
    response.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(await readFile(new URL(file, import.meta.url)));
  } catch {
    response.writeHead(500).end('Could not read file');
  }
}).listen(port, '127.0.0.1', () => console.log('Local: http://127.0.0.1:' + port));
