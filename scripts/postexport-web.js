// Tras `expo export`: ajusta index.html a la subruta (EXPO_BASE_URL) y crea 404.html
// (copia de index.html) para que las rutas profundas funcionen en GitHub Pages.
const fs = require('fs');
const path = require('path');

const base = (process.env.EXPO_BASE_URL || '').replace(/\/+$/, '');
const dist = path.join(__dirname, '..', 'dist');
const indexPath = path.join(dist, 'index.html');

let html = fs.readFileSync(indexPath, 'utf8');
if (base) {
  html = html.replace(/(href|src)="\/(manifest\.webmanifest|icon-[^"]+)"/g, `$1="${base}/$2"`);
}
fs.writeFileSync(indexPath, html);
fs.writeFileSync(path.join(dist, '404.html'), html);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`dist listo (base="${base || '/'}"): index.html, 404.html, .nojekyll`);
