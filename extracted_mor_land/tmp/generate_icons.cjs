const fs = require('fs');
const path = require('path');

function createPngFile(filePath, width, height, bgColor, fgColor, size) {
  // Create a simple PNG with a circle using raw binary data
  // This is a minimal approach - creates a square with a circle in the center
  const size_px = size || width;
  const canvasSize = size_px * size_px * 4; // RGBA
  const buf = Buffer.alloc(canvasSize, 0);
  
  // Set background
  let r, g, b;
  if (bgColor === '#07130f') { r=7; g=19; b=15; }
  else if (bgColor === '#01a164') { r=1; g=161; b=100; }
  else if (bgColor === '#ffffff') { r=255; g=255; b=255; }
  
  // Fill background
  for (let i = 0; i < canvasSize; i += 4) {
    buf[i] = r;     // R
    buf[i+1] = g;   // G  
    buf[i+2] = b;   // B
    buf[i+3] = 255; // A
  }
  
  // Draw circle if fgColor provided
  if (fgColor) {
    // Simple circle calculation
    const cx = size_px / 2;
    const cy = size_px / 2;
    const radius = size_px * 0.4;
    
    for (let y = 0; y < size_px; y++) {
      for (let x = 0; x < size_px; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist <= radius) {
          const idx = (y * size_px + x) * 4;
          buf[idx] = fgColor.startsWith('#') ? parseInt(fgColor.slice(1,3),16) : fgColor[0];
          buf[idx+1] = fgColor.startsWith('#') ? parseInt(fgColor.slice(3,5),16) : fgColor[1];
          buf[idx+2] = fgColor.startsWith('#') ? parseInt(fgColor.slice(5,7),16) : fgColor[2];
          buf[idx+3] = 255;
        }
      }
    }
  }
  
  fs.writeFileSync(filePath, buf);
}

// Create mipmap icons for DMOR CONTROL
const sizes = [
  { name: 'mdpi', width: 48, height: 48 },
  { name: 'hdpi', width: 72, height: 72 },
  { name: 'xhdpi', width: 96, height: 96 },
  { name: 'xxhdpi', width: 144, height: 144 },
  { name: 'xxxhdpi', width: 192, height: 192 }
];

const colors = {
  background: '#07130f',
  foreground: '#01a164'
};

sizes.forEach(s => {
  const filePath = path.join('/workspace/DMOR-LAND-CONTROL/android/app/src/main/mipmap-' + s.name, 'ic_launcher.png');
  createPngFile(filePath, s.width, s.height, colors.background, colors.foreground, s.width);
  console.log('Created', filePath);
});

console.log('All mipmap icons generated');
