import { createServer } from 'node:http';

const [port, color] = process.argv.slice(2);
export const page = (c) => `<!doctype html><meta charset=utf-8><style>body{font:16px sans-serif;margin:24px}
@keyframes spin{to{transform:rotate(360deg)}}#s{width:40px;height:40px;background:#333;animation:spin .7s linear infinite}</style>
<h1>Settings</h1><button style="background:${c};color:#fff;padding:8px 16px;border:0">Save changes</button>`;
export const spin = `<!doctype html><meta charset=utf-8><style>@keyframes spin{to{transform:rotate(360deg)}}#s{width:40px;height:40px;background:#333;animation:spin .7s linear infinite}</style><div id=s></div><p id=now></p><script>now.textContent = new Date().toISOString(); s.style.animationDelay = '-' + Math.random() * 0.7 + 's'</script>`;
export const handler = (c) => (req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(req.url === '/spin' ? spin : page(c));
if (port) createServer(handler(color)).listen(Number(port));
