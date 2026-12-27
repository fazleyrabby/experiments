import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const {
  outputFiles: [js],
} = await build({
  entryPoints: ['src/main.js'],
  define: { EXPORTING: 'false' },
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  legalComments: 'inline',
})
const license = readFileSync('node_modules/three/LICENSE', 'utf8')
const page = readFileSync('src/template.html', 'utf8')
  .replace('/* ride */', () => readFileSync('src/ride.mp3').toString('base64'))
  .replace('/* bundle */', () => js.text.replace(/<\/script/gi, '<\\/script'))
  .replace('</html>', () => `<!-- Three.js\n${license}-->\n</html>`)
writeFileSync('index.html', page)
