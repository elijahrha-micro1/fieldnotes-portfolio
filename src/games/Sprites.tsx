import React from 'react';
import type { SpriteName } from './catalog.ts';

// Original 8×8 atlas: shared by covers, world entities and the asset key. No external image dependency.
const atlas:Record<SpriteName,string[]> = {
  plane:['...w....','...ww...','ooowwooo','.wwwwww.','...ww...','...ww...','..owwo..','...w....'],
  fire:['....o...','...oo...','..oyoo..','.ooyyoo.','ooyyywoo','oyyyywoo','.oyyyyo.','..oooo..'],
  water:['........','..bbbb..','.blbbbl.','bblbbbbl','blbbbblb','bblbbbbl','.bbbbbb.','........'],
  ship:['...w....','...wo...','..wwww..','..wwww..','gggggggg','.gggggg.','..gggg..','bbbbbbbb'],
  port:['..tttt..','..t.....','..t.....','..ttttt.','..t..t..','..t..t..','gggggggg','bbbbbbbb'],
  team:['..ttt...','..kkk...','...t....','..ggg...','.ggggg..','..ggg...','..k.k...','.kk.kk..'],
  animal:['.tt..tt.','..tttt..','..tktk..','...tt...','..ttttt.','.tttttt.','.tt..tt.','.kk..kk.'],
  tree:['...g....','..ggg...','.ggggg..','..ggg...','.ggggg..','ggggggg.','...t....','...t....'],
  base:['...o....','..ooo...','.ooooo..','wwwwwww.','wwgwwgw.','wwwwwgw.','wwgwwgw.','ttttttt.'],
  factory:['.k...k..','.k...k..','.k...k..','.g.g.g..','.gggggg.','.gwgwgg.','.gggggg.','.gggggg.'],
  coin:['..yyyy..','.yyttyy.','yytyytyy','yytttyyy','yyytytyy','yyttttyy','.yyttyy.','..yyyy..'],
  flag:['.tggggg.','.tggggg.','.tgggg..','.t......','.t......','.t......','.t......','tttt....'],
};
const ink:Record<string,string>={w:'#fff9e9',o:'#e77436',y:'#ecc65c',t:'#b39b72',k:'#192e26',g:'#467253',b:'#476e75',l:'#82aaa4'};
export function PixelSprite({name,x=0,y=0,size=32,tint}:{name:SpriteName;x?:number;y?:number;size?:number;tint?:string}){
  return <g transform={`translate(${x} ${y}) scale(${size/8})`} shapeRendering="crispEdges" aria-hidden="true">{atlas[name].flatMap((row,j)=>[...row].map((pixel,i)=>pixel==='.'?null:<rect key={`${i}-${j}`} x={i} y={j} width="1" height="1" fill={pixel==='g'&&tint?tint:ink[pixel]}/>))}</g>;
}
export function SpriteIcon({name,size=32}:{name:SpriteName;size?:number}){return <svg width={size} height={size} viewBox="0 0 8 8" aria-hidden="true"><PixelSprite name={name} size={8}/></svg>;}
export function Terrain({ocean=false,cover=false}:{ocean?:boolean;cover?:boolean}){
  return <g aria-hidden="true" shapeRendering="crispEdges">
    <rect width="640" height="360" fill={ocean?'#294d50':'#254b38'}/>
    {Array.from({length:160},(_,i)=>{const x=(i*97)%640,y=(i*53)%360;return <rect key={i} x={Math.floor(x/8)*8} y={Math.floor(y/8)*8} width={ocean?24:16} height="4" fill={ocean?'#3d6564':i%3?'#30573c':'#446344'} opacity=".8"/>;})}
    {ocean?<><path d="M0 0H640V32H560V56H496V80H360V56H248V80H152V112H72V192H0Z" fill="#a79670"/><path d="M0 304H88V280H176V304H296V336H424V360H0Z" fill="#a79670"/><path d="M560 232H640V360H472V328H512V280H560Z" fill="#a79670"/></>:<><path d="M0 136H120V152H240V168H344V192H464V208H640" fill="none" stroke="#75948a" strokeWidth="16"/><path d="M16 320H160V280H288V256H400V216H624" fill="none" stroke="#8e845e" strokeWidth="8"/>{Array.from({length:cover?35:48},(_,i)=>{const x=(i*137+18)%620,y=(i*79+12)%340;return <PixelSprite key={i} name="tree" x={x} y={y} size={16+(i%2)*8}/>;})}</>}
    {Array.from({length:21},(_,i)=><path key={i} d={`M${i*32} 0V360`} stroke="#e4d6ad" strokeOpacity=".055"/>)}
    {Array.from({length:12},(_,i)=><path key={i} d={`M0 ${i*32}H640`} stroke="#e4d6ad" strokeOpacity=".055"/>)}
  </g>;
}
