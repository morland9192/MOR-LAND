const fs = require('fs');
const url = 'https://storage.googleapis.com/flutter_infra_release/releases/stable/linux/flutter_linux_3.50.4-stable.tar.xz';
fetch(url)
  .then(r => { if (!r.ok) throw new Error('status ' + r.status); return r.arrayBuffer(); })
  .then(b => { fs.writeFileSync('/tmp/flutter.tar.xz', Buffer.from(b)); console.log('downloaded', b.byteLength); })
  .catch(e => console.log('ERR', e.message));
