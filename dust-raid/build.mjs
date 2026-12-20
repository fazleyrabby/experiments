import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { loadSculta } from 'sculta-3d'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// Make one reusable strip of sand. The game deforms each copy to the stage profile.
const grid = Array.from({ length: 33 }, (_, i) =>
  Array.from({ length: 49 }, (_, j) => '(' + (j - 24) + ',' + i + ',0)').join(','),
)
let source = await readFile('raid.sculta', 'utf8')
source += '\nground = sheet([[' + grid.join('],[') + ']],t=0.1)\n'
for (let k = 0; k < 4; k++) {
  const levels = [
    [0, 1.25],
    [0.09, 1.08],
    [0.16, 1],
    [0.212, 0.94],
    [0.228, 1.01],
    [0.34, 0.92],
    [0.37, 0.96],
    [0.4, 0.85],
    [0.51, 0.828],
    [0.534, 0.866],
    [0.55, 0.815],
    [0.63, 0.78],
    [0.71, 0.82],
    [0.74, 0.75],
    [0.834, 0.697],
    [0.86, 0.73],
    [0.96, 0.67],
    [1.0, 0.54],
  ]
  const rings = levels.map(([h, r]) => {
    const points = Array.from({ length: 38 }, (_, i) => {
      const angle = (Math.PI * i) / 19
      const radius =
        r *
        (1 +
          0.13 * Math.sin(7 * angle + k) +
          0.11 * Math.cos(3 * angle + 2 * k) +
          0.065 * Math.sin(8 * h + 13 * angle) +
          0.077 * Math.sin(19 * angle + 1.45 * k + h * 4.4) +
          0.038 * Math.cos(13 * angle + 35 * h))
      return (
        '(' +
        (Math.cos(angle) * radius + h * k * 0.06).toFixed(4) +
        ',' +
        (Math.sin(angle) * radius).toFixed(4) +
        ')'
      )
    })
    return '(' + h + ',[' + points.join(',') + '])'
  })
  source += 'butte' + k + ' = loft([' + rings.join(',') + ']) | smooth(24)\n'
}
const session = (await loadSculta()).createSession()
const result = session.eval(source, { strict: true })
for (const [name, part] of Object.entries(result.parts)) {
  if (!part.watertight || part.non_manifold_edges) throw Error('Invalid solid ' + name)
}
const glb = session.exportSceneBytes('glb')
const { scene } = await new GLTFLoader().parseAsync(glb.slice().buffer, '')
const parts = {}
scene.traverse((mesh) => {
  if (!mesh.isMesh) return
  const g = mergeVertices(mesh.geometry)
  const encode = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64')
  parts[mesh.name] = [
    encode(g.attributes.position.array),
    encode(g.attributes.normal.array),
    encode(new Uint16Array(g.index.array)),
  ]
})
console.log('Sculta solids:', Object.keys(parts).length)
const { outputFiles } = await build({
  entryPoints: ['game.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
  define: { SCULTA_PARTS: JSON.stringify(parts) },
  legalComments: 'inline',
})
const fonts = [
  ['Title', 'kanit', '900-italic'],
  ['Labels', 'barlow-condensed', '700-normal'],
]
let css = await readFile('style.css', 'utf8')
for (const [name, family, file] of fonts) {
  const font = await readFile(
    'node_modules/@fontsource/' + family + '/files/' + family + '-latin-' + file + '.woff2',
  )
  css +=
    '@font-face{font-family:' +
    name +
    ';src:url(data:font/woff2;base64,' +
    font.toString('base64') +
    ') format("woff2")}'
}
const license = await readFile('node_modules/three/LICENSE', 'utf8')
const html = await readFile('page.html', 'utf8')
await writeFile(
  'index.html',
  html
    .replace('<!-- css -->', () => '<style>' + css + '</style>')
    .replace(
      '<!-- js -->',
      () =>
        '<script>/*' +
        license +
        '*/' +
        outputFiles[0].text.replace(/<\/script/gi, '<\\/script') +
        '</script>',
    ),
)
