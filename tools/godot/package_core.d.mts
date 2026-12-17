export interface Manifest {version:1;id:string;entry:string;wasmPath?:string;files:Record<string,{sha256:string;bytes:number}>}
export interface CheckWebOptions {cdnUrl?:string;fetchImpl?:typeof fetch}
export function packageWeb(source:string,destination:string):Promise<Manifest>;
export function checkWeb(destination:string,options?:CheckWebOptions):Promise<Manifest>;
