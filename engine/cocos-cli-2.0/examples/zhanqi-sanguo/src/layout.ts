export const width=960, height=540
export const size:[number,number]=[width,height]
export const fit='contain'
export const gold='#ffda83',paper='#fff2d1',red='#ff9374',green='#9ef493',muted='#cbb896'
export const ink='#452717'
export const shadow='#1c100c'
export const wrap=(s:string,n:number)=>Array.from(s||'').reduce<string[]>((lines,ch)=>{
    if(ch==='\n'||lines[lines.length-1].length>=n)lines.push('')
    if(ch!=='\n')lines[lines.length-1]+=ch
    return lines
},[''])
