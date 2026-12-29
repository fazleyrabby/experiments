import {execFileSync} from 'node:child_process'
import {openSync,readSync,closeSync} from 'node:fs'
const raw=process.argv[2],out=process.argv[3]||'Passo-Rosso.mp4'
if(!raw)throw Error('Provide the capture folder printed by clip.mjs')
const file=openSync(raw+'/frames','r'),first=Buffer.alloc(2)
readSync(file,first,0,2,0);closeSync(file)
const jpeg=first.readUInt16BE()===0xffd8
const codec=jpeg?['-c:v','libx264','-crf','17','-preset','fast','-pix_fmt','yuv420p']:['-c:v','copy','-bsf:v','setts=ts=N:duration=1:time_base=1/60']
execFileSync('ffmpeg',['-hide_banner','-nostdin','-n','-loglevel','warning','-r','60','-f',jpeg?'mjpeg':'h264','-i',raw+'/frames',
 '-f','f32le','-ar','48000','-ac','2','-i',raw+'/stereo.f32',
 ...codec,'-video_track_timescale','60000','-af','highpass=f=28,afade=t=in:d=0.17,afade=t=out:st=35.48:d=0.52',
 '-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=Passo Rosso | Alpine Run',out],{stdio:'inherit'})
