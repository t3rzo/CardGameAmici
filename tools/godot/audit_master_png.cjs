/** Inspect original generated RGBA PNGs without modifying their pixels. */
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path'),crypto=require('node:crypto');
function audit(file){
 const bytes=fs.readFileSync(file),width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
 if(bytes[24]!==8||bytes[25]!==6||bytes[28]!==0)throw Error('Expected non-interlaced8-bit RGBA PNG: '+file);
 const chunks=[];for(let offset=8;offset<bytes.length;){const size=bytes.readUInt32BE(offset),kind=bytes.toString('ascii',offset+4,offset+8);if(kind==='IDAT')chunks.push(bytes.subarray(offset+8,offset+8+size));offset+=size+12;}
 const raw=zlib.inflateSync(Buffer.concat(chunks)),stride=width*4;let previous=Buffer.alloc(stride),minX=width,minY=height,maxX=-1,maxY=-1,visibleMinX=width,visibleMinY=height,visibleMaxX=-1,visibleMaxY=-1,partial=0,opaque=0,transparent=0;
 if(raw.length!==(stride+1)*height)throw Error('Unexpected PNG scanline length: '+file);
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<height;y++){
  const offset=y*(stride+1),filter=raw[offset],row=Buffer.from(raw.subarray(offset+1,offset+1+stride));
  if(filter>4)throw Error('Invalid PNG filter: '+file);
  for(let i=0;i<stride;i++){const a=i>=4?row[i-4]:0,b=previous[i],c=i>=4?previous[i-4]:0;row[i]=(row[i]+(filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):filter===4?paeth(a,b,c):NaN))&255;}
  for(let x=0;x<width;x++){const alpha=row[x*4+3];if(alpha===0)transparent++;else{opaque+=Number(alpha===255);partial+=Number(alpha<255);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);if(alpha>=128){visibleMinX=Math.min(visibleMinX,x);visibleMaxX=Math.max(visibleMaxX,x);visibleMinY=Math.min(visibleMinY,y);visibleMaxY=Math.max(visibleMaxY,y);}}}
  previous=row;
 }
 return {file,width,height,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),alpha:{transparent,opaque,partial},bbox:[minX,minY,maxX+1,maxY+1],visibleBboxAtAlpha128:[visibleMinX,visibleMinY,visibleMaxX+1,visibleMaxY+1],bodyHeight:visibleMaxY-visibleMinY+1,clipped:minX===0||minY===0||maxX===width-1||maxY===height-1,warnings:[...(partial?['Source has partial-alpha pixels; approved pixel finishing must make alpha binary.']:[]),'Unregistered master candidate: not a runtime animation atlas.']};
}
module.exports={audit};
if(require.main===module){const root=path.resolve('art/passive-cast');const result=['antonio','bruno','marco','stepan'].map(name=>audit(path.join(root,name,name==='marco'?'master-candidate-v2.png':'master-candidate.png')));fs.writeFileSync(path.join(root,'master-qa.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result.map(({file,width,height,clipped,alpha})=>({name:path.basename(path.dirname(file)),width,height,clipped,alpha})),null,2));}
