// remove-stylized.mjs - removes the "Stylized" car. Run from the game folder:  node remove-stylized.mjs
import fs from 'node:fs';
const edit = (file, fn, label) => {
  if (!fs.existsSync(file)) return console.log('WARNING ', file, 'not found');
  const s = fs.readFileSync(file, 'utf8'), out = fn(s);
  if (out === s) return console.log('no change', file, '(' + label + ' - already done or text differs)');
  fs.copyFileSync(file, file + '.bak'); fs.writeFileSync(file, out); console.log('edited   ', file);
};
edit('src/config/vehicles.js', s => s.replace(/\n  \{ id: 'stylized'.*\},?(?=\n)/, ''), 'roster');
edit('src/ModelLibrary.js', s => s.replace(/\n  'sk_stylized':.*(?=\n)/, '').replace("'sk_stylized', ", ''), 'model spec');
// a saved game that still has the removed car selected falls back to the starter car
edit('src/systems/VehicleStore.js', s => s.replace('const selected = () => V().selected;', "const selected = () => (getVehicle(V().selected) && V().owned.includes(V().selected) ? V().selected : 'sedan');"), 'selected fallback');
if (fs.existsSync('models/sk_stylized.glb')) { fs.unlinkSync('models/sk_stylized.glb'); console.log('removed   models/sk_stylized.glb'); }
console.log('Done. Ctrl+Shift+R in the browser.');
