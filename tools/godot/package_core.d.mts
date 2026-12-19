export interface Manifest {version:1;id:string;entry:string;wasmPath?:string;files:Record<string,{sha256:string;bytes:number}>}
export interface PackageWebOptions {strictPck?:boolean}
export interface CheckWebOptions {cdnUrl?:string;fetchImpl?:typeof fetch;strictPck?:boolean}
export function validateGodotPck(bytes:Buffer|Uint8Array,name:string,options?:PackageWebOptions):void;
export function packageWeb(source:string,destination:string,options?:PackageWebOptions):Promise<Manifest>;
export function checkWeb(destination:string,options?:CheckWebOptions):Promise<Manifest>;
