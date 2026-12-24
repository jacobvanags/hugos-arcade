const fs = require('node:fs');
const path = require('node:path');

// Include notices for the fonts and libraries Vite embeds in the renderer.
const modules = [
  '@fontsource/bungee', '@fontsource/silkscreen', '@fontsource-variable/inter',
  '@fontsource-variable/jetbrains-mono', 'react', 'react-dom', 'scheduler',
  'react-router', 'react-router-dom', '@remix-run/router',
];
const notices = modules.map(name => {
  const dir = path.join(__dirname, '..', 'node_modules', name);
  const license = fs.readdirSync(dir).find(file => /^license(\.md|\.txt)?$/i.test(file));
  if (!license) throw new Error(`Missing notice for ${name}`);
  return `${name}\n\n${fs.readFileSync(path.join(dir, license), 'utf8')}`;
});
fs.writeFileSync(path.join(__dirname, 'web', 'NOTICES.txt'), notices.join('\n\n'));
