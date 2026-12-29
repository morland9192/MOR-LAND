const fs = require('fs');
const path = require('path');

const sizes = {mdpi: 36, hdpi: 48, xhdpi: 72, xxhdpi: 96, xxxhdpi: 128};
const colors = { background: '07130f', foreground: '01a164' }; // Charcoal black, Emerald green

for (const [density, size] of Object.entries(sizes)) {
  const canvasSize = size * 4;
  const buf = Buffer.alloc(canvasSize * canvasSize * 4, 0);
  
  // Fill background color
  const bg = parseInt(colors.background, 16);
  for (let i = 0; i < canvasSize * canvasSize * 4; i += 4) {
    buf[i] = (bg >> 16) & 255;
    buf[i + 1] = (bg >> 8) & 255;
    buf[i + 2] = bg & 255;
    buf[i + 3] = 255;
  }
  
  // Draw simple "D" shape: left half in foreground, right half transparent/background mix
  const center = canvasSize / 2;
  for (let y = 0; y < canvasSize; y++) {
    for (let x = 0; x < canvasSize; x++) {
      const idx = (y * canvasSize + x) * 4;
      if (x < center) {
        // Foreground color for left half
        buf[idx] = (parseInt(colors.foreground, 16) >> 16) & 255;
        buf[idx + 1] = (parseInt(colors.foreground, 16) >> 8) & 255;
        buf[idx + 2] = parseInt(colors.foreground, 16) & 255;
      } else {
        // Background color for right half (already set)
      }
      buf[idx + 3] = 255;
    }
  }
  
  const outPath = path.join('/workspace/DMOR-LAND-CONTROL/android/app/src/main/mipmap-' + density, 'ic_launcher.png');
  fs.writeFileSync(outPath, buf);
  console.log('Created mipmap-' + density);
}

console.log('All mipmap icons created');
