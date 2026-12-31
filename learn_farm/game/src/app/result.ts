export interface Result { ok:boolean, message:string, terrain?:boolean, plants?:boolean }
export const reject = (message:string):Result => ({ok:false,message})
export const success = (message:string,terrain=false,plants=false):Result => ({ok:true,message,terrain,plants})
