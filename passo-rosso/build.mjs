import {build} from 'esbuild'
import {readFileSync, writeFileSync} from 'node:fs'
const read = path => readFileSync(path, 'utf8')
const {outputFiles:[bundle]} = await build({
  entryPoints:['src/main.js'], bundle:true, format:'iife', write:false, minify:true, legalComments:'inline'
})
writeFileSync('index.html',read('src/page.html')
  .replace('<!-- style -->',()=>'<style>'+read('src/style.css')+'</style>')
  .replace('<!-- bundle -->',()=>'<script>/*'+read('node_modules/three/LICENSE')+'*/\n'+bundle.text.replace(/[ \t]+$/gm,'').replace(/^ +\t/gm,'\t').replace(/<\/script/gi,'<\\/script')+'</script>'))
