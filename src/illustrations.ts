// Original transparent miniatures. A common light source and material gradient
// keep the supplemental artwork readable at both command and world scale.
const metal=(d,fill='url(#alloy)')=>'<path stroke="#0a192b" stroke-width="2" stroke-linejoin="round" fill="'+fill+'" d="'+d+'"/>'
const glow=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="url(#core)"/>'
const mirror=d=>d+'<g transform="translate(96 0) scale(-1 1)">'+d+'</g>'
const base=metal('M9 72L45 51 86 68 87 79 49 92 9 83Z')+metal('M13 71L46 57 80 70 48 82Z','#475263')
const spine=mirror(metal('M48 87L12 77 6 43 20 64 16 22 34 62 42 33Z'))
const insect=mirror(metal('M47 33L20 12 29 35 8 26 19 53 4 78 29 59 34 77 20 90 44 83Z'))
const pictures={
 transportCap:insect+metal('M21 42Q18 4 48 4Q79 4 76 42L68 69 54 81 42 81 27 68Z','#9b537d')+mirror(metal('M17 44Q0 66 26 79L39 62 29 39Z','#be896f')+glow(30,50,8))+glow(48,27,12),
 tumor:metal('M8 63Q5 31 29 30Q47 3 69 31Q94 30 87 64L61 82 25 77Z','#90396e')+glow(28,55,13)+glow(55,37,17)+glow(67,62,11),
 sensor:base+metal('M34 71L43 25 53 25 61 71 49 77Z')+metal('M14 23Q24 68 66 47L81 11Q51 33 14 23Z')+metal('M47 39L55 10 59 9 54 40Z')+glow(56,11,7)+glow(47,66,5),
 hellbat:mirror(metal('M45 49L24 54 21 78 12 86 14 91 42 89Z')+metal('M48 23L20 14 6 28 9 57 28 64 40 47Z')+metal('M8 43L24 40 27 71 10 75Z')+glow(17,68,7))+metal('M24 29L47 15 73 29 65 57 46 67 29 55Z')+metal('M36 29L60 28 55 42 39 42Z','#ffaf39')+glow(48,50,6),
 mothership:mirror(metal('M48 5L36 26 4 54 36 52 6 73 38 67 48 92Z')+metal('M42 32L17 50 45 46Z','#2b9eac')+glow(26,59,4))+metal('M48 19L69 50 48 78 27 50Z')+glow(48,49,14)+glow(48,49,6),
 nydus:base+spine+metal('M28 68Q9 23 46 13Q88 26 68 69L48 85Z')+metal('M23 45Q44 17 74 39L62 62 48 72Z','#270c2e')+mirror(metal('M24 40L37 35 42 59Z','#eac885'))+glow(48,61,6),
 worm:spine+metal('M14 79Q61 64 34 36L28 16 51 3 82 18 90 51 76 40 60 39 67 60 50 86Z')+metal('M32 15L51 3 85 17 79 24 45 31Z')+glow(62,23,6),
 turretBot:base+metal('M27 62L34 32 61 26 76 56 53 73Z')+metal('M33 34L84 12 89 24 46 48Z')+glow(42,53,9),
 changeling:insect+metal('M47 9Q87 58 48 80Q10 64 47 9Z')+glow(49,39,12),
 broodling:insect+metal('M20 55L48 15 84 37 52 77Z')+glow(66,40,6)
}
const marks=[
 'M16 69L29 29 46 48 70 9 80 47 52 87Z',
 'M10 50L50 12 84 52 66 73 48 48 28 80Z',
 'M16 16L80 19 69 66 47 89 24 67Z',
 'M11 65L50 25 46 10 86 13 85 52 69 47 31 86Z',
 'M12 19L47 36 85 19 74 52 48 77 22 54Z',
 'M43 6L54 6 56 38 89 44 89 55 55 57 52 89 42 89 39 55 7 52 7 42 39 39Z'
]
const families=[
 'blue warhead nuke grenade bombAir acid dash frenzy',
 'drill buried tunnel talons anchor hideGround spines seismic',
 'steel plating guardian veil hide personal matrix cloud',
 'servos mag rotors ballistics fuel tracking ship gravity boosters flux pulse transform payload lockon snipe recall transit',
 'glaives shadow destabilize shadowStep illusion parasite decoy sacs synthesis adrenal neural',
 'shells missile autoTurret timewarp'
]
const palette={T:['#e0e8ef','#54718f','#fb7233'],P:['#fff7bd','#926433','#48dfff'],Z:['#f9b480','#7b3569','#b4ff40']}
export function illustration(r,k){
 if(!palette[r])return ''
 let shape=pictures[k]
 const i=families.findIndex(row=>row.split(' ').includes(k))
 if(!shape&&i<0)return ''
 const [a,b,c]=palette[r]
 if(!shape){
   const n=families[i].split(' ').indexOf(k)
   shape=metal(marks[i])+glow(48,46,12)+
    '<g fill="'+c+'" stroke="#0d2037" stroke-width="1">'+
    Array.from({length:1+n%4},(_,j)=>'<path d="M'+(9+j*14)+' 85l5 -10h9l-5 10z"/>').join('')+
    '</g>'+['','<path d="M18 10h60" stroke="#e7f4ff" stroke-width="6"/>','<path d="M10 15l75 64" stroke="#e7f4ff" stroke-width="6"/>','<path d="M10 80l72 -70" stroke="#e7f4ff" stroke-width="6"/>'][Math.floor(n/4)]
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 96 96"><defs><linearGradient id="alloy" x2=".45" y2="1"><stop stop-color="'+a+'"/><stop offset=".37" stop-color="'+b+'"/><stop offset=".54" stop-color="'+a+'"/><stop offset=".65" stop-color="'+b+'"/><stop offset="1" stop-color="#192434"/></linearGradient><radialGradient id="core"><stop stop-color="white"/><stop offset=".5" stop-color="'+c+'"/><stop offset="1" stop-color="#123040"/></radialGradient></defs>'+shape+'</svg>'
 return 'data:image/svg+xml,'+encodeURIComponent(svg)
}
