import {useState,useEffect} from 'react'
export type Art='danang'|'daklak'|'hcm'|'world'
export type Place={name:string,sub:string,lat:number,lon:number,art?:Art}
export const artOf=(p:Place):Art=>p.art??'world'
export const vn:Place[]=[
{name:'Đà Nẵng',sub:'',lat:16.067,lon:108.22,art:'danang'},
{name:'Đắk Lắk',sub:'Buôn Ma Thuột',lat:12.667,lon:108.04,art:'daklak'},
{name:'TP. Hồ Chí Minh',sub:'',lat:10.78,lon:106.7,art:'hcm'}]
export const defaults:Place[]=[
{name:'Tokyo',sub:'Nhật Bản',lat:35.68,lon:139.69},
{name:'London',sub:'Anh',lat:51.51,lon:-0.13},
{name:'New York',sub:'Hoa Kỳ',lat:40.71,lon:-74}]
export const id=(p:Place)=>p.lat+','+p.lon
export function saved<T>(key:string,fallback:T):T{
 try{return JSON.parse(localStorage.getItem(key)??'null')??fallback}catch{return fallback}
}
export function save(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
type Series={time:string[],temperature_2m:number[],weather_code:number[],wind_speed_10m:number[],precipitation_probability:number[],is_day:number[],uv_index:number[],temperature_2m_min:number[],temperature_2m_max:number[]}
export type Forecast={current:{time:string,temperature_2m:number,apparent_temperature:number,relative_humidity_2m:number,wind_speed_10m:number,is_day:number,weather_code:number},hourly:Series,daily:Series,timezone:string,stamp:number}
export function useWeather(places:Place[]){
 const [data,set]=useState<Record<string,Forecast>>({})
 const [failed,fail]=useState<string[]>([])
 const [version,reload]=useState(0)
 useEffect(()=>{
 const controller=new AbortController()
 async function refresh(){
 fail([])
 await Promise.all(places.map(async p=>{
 const k=id(p), cache=saved<Forecast|null>('wx:'+k,null)
 const put=(d:Forecast)=>set(old=>({...old,[k]:d}))
 if(cache){put(cache);if(Date.now()-cache.stamp<600000)return}
 try{
 const url='https://api.open-meteo.com/v1/forecast?latitude='+p.lat+'&longitude='+p.lon+'&timezone=auto&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,is_day,weather_code&hourly=temperature_2m,precipitation_probability,wind_speed_10m,weather_code,is_day,uv_index&daily=temperature_2m_max,temperature_2m_min,weather_code'
 const res=await fetch(url,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])})
 const d=await res.json()
 if(!res.ok||!d.current||!d.hourly||!d.daily)throw Error()
 d.stamp=Date.now();save('wx:'+k,d);put(d)
 }catch{if(!controller.signal.aborted)fail(old=>[...old,k])}
 }))
 }
 refresh()
 const timer=setInterval(refresh,900000)
 return ()=>{clearInterval(timer);controller.abort()}
 },[places.map(id).join('|'),version])
 return {data,failed,retry:()=>reload(v=>v+1)}
}
