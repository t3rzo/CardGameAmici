export interface Manifest {version:1;id:string;entry:string;files:Record<string,{sha256:string;bytes:number}>}
export function packageWeb(source:string,destination:string):Promise<Manifest>;
export function checkWeb(destination:string):Promise<Manifest>;
