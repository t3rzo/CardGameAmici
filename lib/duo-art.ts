/** Coordinates of real generated atlas frames; all motion uses the encounter clock. */
export const DUO_ART={cell:512,columns:6,frames:24,root:'/images/ugo-cesarini-original/'} as const;
export function drawDuoAtlas(ctx:CanvasRenderingContext2D,image:HTMLImageElement,frame:number,x:number,y:number,size:number){
 if(!image.complete||!image.naturalWidth)return;
 const index=Math.max(0,Math.min(DUO_ART.frames-1,Math.floor(frame)));
 ctx.drawImage(image,(index%DUO_ART.columns)*DUO_ART.cell,Math.floor(index/DUO_ART.columns)*DUO_ART.cell,DUO_ART.cell,DUO_ART.cell,x-size/2,y-size/2,size,size);
}
