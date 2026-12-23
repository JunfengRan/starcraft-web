// Optional import step only. Ordinary builds use the checked-in WebP atlases.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const root=process.argv[2]||'../Starcraft/写实素材库'
async function pack(name,dirs,size,cols){
 const inputs=[]
 for(const dir of dirs)for(const r of ['P','Z','T','U']){
   const base=path.join(root,dir,r)
   if(!fs.existsSync(base))continue
   for(const file of fs.readdirSync(base).filter(f=>f.endsWith('.png')).sort()){
     const key=r+'/'+file.slice(0,-4)
     if(!inputs.some(x=>x.key===key))inputs.push({key,input:path.join(base,file)})
   }
 }
 const rows=Math.ceil(inputs.length/cols)
 const atlas=sharp({create:{width:cols*size,height:rows*size,channels:4,background:'#00000000'}})
 await atlas.composite(inputs.map(({input},i)=>({input,left:i%cols*size,top:Math.floor(i/cols)*size})))
   .webp({quality:90,alphaQuality:94}).toFile('data/art/'+name+'.webp')
 return {size,cols,rows,keys:inputs.map(x=>x.key)}
}
;(async()=>{
 const icons=await pack('icons',['icons','levels','skills'],128,16)
 const sprites=await pack('sprites',['sprites'],256,12)
 fs.writeFileSync('data/art/index.json',JSON.stringify({icons,sprites})+'\n')
 console.log(icons.keys.length,sprites.keys.length)
})()
