// One-use localhost receiver for the in-browser WebGL export.
import {build} from 'esbuild'
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import {appendFileSync,mkdirSync,writeFileSync} from 'node:fs'
const key=randomUUID(),root='.qa/'+key
const {outputFiles:[bundle]}=await build({entryPoints:['src/clip.js'],bundle:true,minify:true,write:false})
const html='<!doctype html><title>Rendering race</title><style>body{margin:0;background:black}canvas{width:100%;height:100vh;object-fit:contain}</style><canvas></canvas><script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>'
mkdirSync(root,{recursive:true})
let batch=0
const server=createServer(async(req,res)=>{
 if(req.method==='GET'&&req.url==='/'+key){
  res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'})
  return res.end(html)
 }
 if(req.method!=='POST'||req.headers['x-render']!==key||!['/log','/frames','/sound'].includes(req.url)){
  res.writeHead(404);return res.end()
 }
 const data=[]
 let size=0
 for await(const bytes of req){
  size+=bytes.length
  if(size>48000000){res.writeHead(413);return res.end()}
  data.push(bytes)
 }
 const block=Buffer.concat(data)
 if(req.url==='/log')console.log(block.toString().slice(0,1000))
 if(req.url==='/frames'){
  appendFileSync(root+'/frames',block)
  console.log('Frames',++batch*30)
 }
 if(req.url==='/sound'){
  writeFileSync(root+'/stereo.f32',block)
  console.log('Completed',root)
  server.close()
 }
 res.end('OK')
})
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'+key))
