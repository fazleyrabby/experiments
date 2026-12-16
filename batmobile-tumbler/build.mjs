import {build} from 'esbuild'
import {readFileSync, writeFileSync} from 'node:fs'
for(const [entry,page,out] of [['viewer','page','index'],['drive','drive','drive']]){
const {outputFiles} = await build({
  entryPoints:['src/'+entry+'.js'], bundle:true, format:'iife', write:false,
  minify:true, alias:{three:'three'}, legalComments:'inline'
})
const license=readFileSync('node_modules/three/LICENSE','utf8')
const html=readFileSync('src/'+page+'.html','utf8')
writeFileSync(out+'.html',html.replace('<!-- bundle -->',()=>'<script>/*'+license+'*/\n'+outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>'))

}
