const fs = require('fs');
const url = 'https://storage.googleapis.com/flutter_infra_release/releases/stable/linux/flutter_linux_3.50.4-stable.tar.xz';
(async () => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('status ' + res.status);
  const total = parseInt(res.headers.get('content-length') || '0', 10);
  console.log('total bytes', total);
  const ws = fs.createWriteStream('/tmp/flutter.tar.xz');
  let received = 0;
  for await (const chunk of res.body) {
    ws.write(chunk);
    received += chunk.length;
    if (received % (50 * 1024 * 1024) < 1024 * 1024) console.log('progress', (received / total * 100).toFixed(1) + '%');
  }
  ws.end();
  console.log('done', received);
})().catch(e => console.log('ERR', e.message));
