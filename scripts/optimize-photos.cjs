const sharp=require('sharp');
const src='C:/Users/ASUS/AppData/Local/Temp/claude/46939d92cc0ee9ad/bd5c2582-7c0c-4fbf-80f3-99b50a58e245/images/';
const out='C:/Users/ASUS/Documents/FellowshipDashboard/src/assets/photos/';
const names={2:'chat',3:'wall',4:'cards',5:'mic',6:'banner',7:'crowd',8:'circle',9:'speaker',10:'hands',11:'letters',12:'cheer',13:'group'};
(async()=>{ for(const [n,name] of Object.entries(names)){ const r=await sharp(src+n+'.jpg').rotate().resize({width: n==='6'?900:1280,withoutEnlargement:true}).webp({quality:68}).toFile(out+name+'.webp'); console.log(name,r.width+'x'+r.height,Math.round(r.size/1024)+'KB'); } })();
