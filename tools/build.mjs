import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const { buildSync } = createRequire(import.meta.url)('esbuild')
const atlas=name=>'data:image/webp;base64,'+read('data/art/'+name+'.webp').toString('base64')
const {icons,sprites}=JSON.parse(read('data/art/index.json','utf8'))
const bundle = (name, format) =>
  buildSync({
    entryPoints: ['src/' + name + '.ts'],
    bundle: true,
    write: false,
    target: 'es2021',
    format,
    charset: 'utf8',
  }).outputFiles[0].text
mkdirSync('dist', { recursive: true })
write(
  'dist/index.html',
  read('src/index.html', 'utf8')
    .replace('/*STYLE*/', () =>
      (read('src/style.css', 'utf8')+read('src/command.css','utf8')+'.art{background-image:url('+atlas('icons')+');background-size:'+icons.cols*100+'% '+icons.rows*100+'%}.art.figure{background-image:url('+atlas('sprites')+');background-size:'+sprites.cols*100+'% '+sprites.rows*100+'%}').replace(
        /COVER(?:_(T|P|SKY))?/g,
        (_,name)=>name?'data:image/jpeg;base64,'+read('src/cover-'+name.toLowerCase()+'.jpg').toString('base64')
          :'data:image/png;base64,'+read('src/cover.png').toString('base64'),
      ),
    )
    .replace('/*GAME*/', () => bundle('game', 'iife').replace('SPRITE_ATLAS',()=>atlas('sprites'))),
)
write('AAA星际争霸网页版.html',read('dist/index.html'))
write('dist/engine.mjs', bundle('engine', 'esm'))
write('dist/replay.mjs',bundle('replay','esm'))
write('dist/advice.mjs',bundle('advice','esm'))
write('dist/link.mjs',bundle('link','esm'))
write('dist/illustrations.mjs',bundle('illustrations','esm'))
