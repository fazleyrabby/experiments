import {build} from 'esbuild'
import {readFileSync, writeFileSync} from 'node:fs'
const {outputFiles} = await build({
  entryPoints:['src/viewer.js'], bundle:true, format:'iife', write:false,
  supported:{'template-literal':false},
  minify:true, alias:{three:'three'}, legalComments:'inline'
})
const license=readFileSync('node_modules/three/LICENSE','utf8')
const html=readFileSync('src/page.html','utf8')
writeFileSync('index.html',html.replace('<!-- bundle -->',()=>'<script>/*'+license+'*/\n'+outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>'))
