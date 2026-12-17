import {useEffect,useMemo,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Wind,Search,Cloud,CloudSun,CloudMoon,Sun,Moon,CloudRain,CloudLightning,CloudFog,Snowflake,Star,CloudDrizzle} from 'lucide-react'
import {motion} from 'motion/react'
import {AreaChart,Area,ResponsiveContainer,YAxis,Tooltip} from 'recharts'
import {kindOf,labelOf} from './ambience/kind'
import {Ambience} from './ambience/Ambience'
import {AudioEngine} from './ambience/audio'
import {mixFor} from './ambience/mix'
import {SoundToggle} from './ambience/SoundToggle'
import {vn,defaults,useWeather,id,save,saved,artOf,type Forecast,type Place} from './weather'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import './style.css'

const icons={sunny:Sun,night:Moon,cloudy:CloudSun,cloudynight:CloudMoon,drizzle:CloudDrizzle,rain:CloudRain,heavy:CloudRain,storm:CloudLightning,fog:CloudFog}
function conditions(c:number,day:number|boolean=1){
 const k=kindOf(c,day)
 const Icon=(c>=71&&c<=77)||c===85||c===86?Snowflake:c===3?Cloud:icons[k]
 return [labelOf(c,day),Icon] as const
}
function Lookup({choose}:{choose:(p:Place)=>void}){
 const [q,query]=useState(''),[results,set]=useState<Place[]>([]),[message,msg]=useState('')
 useEffect(()=>{
 set([]);msg('')
 if(q.trim().length<2)return
 const ctl=new AbortController()
 msg('Đang tìm…')
 const timer=setTimeout(async()=>{
 try{
 const r=await fetch('https://geocoding-api.open-meteo.com/v1/search?language=vi&count=6&name='+encodeURIComponent(q.trim()),{signal:ctl.signal})
 if(!r.ok)throw Error()
 const list=(await r.json()).results||[]
 set(list.map((x:any)=>({name:x.name,sub:[x.admin1,x.country].filter(Boolean).join(', '),lat:x.latitude,lon:x.longitude})))
 msg(list.length?'':'Không tìm thấy thành phố')
 }catch{if(!ctl.signal.aborted)msg('Không thể tìm kiếm. Vui lòng thử lại.')}
 },350)
 return ()=>{clearTimeout(timer);ctl.abort()}
 },[q])
 function pick(p:Place){choose(p);query('')}
 return <div className="lookup flex items-center gap-3" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))query('')}}>
 <Search size={20}/><input type="search" aria-label="Tìm thành phố" placeholder="Tìm thành phố…" value={q} onChange={e=>query(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&results.length)pick(results[0]);if(e.key==='Escape')query('')}}/>
 {q.trim().length>=2&&<div className="menu">{message||results.map(p=><button key={id(p)} onMouseDown={e=>e.preventDefault()} onClick={()=>pick(p)}>{p.name} · {p.sub}</button>)}</div>}</div>
}
const metrics=['Nhiệt độ','Mưa','Gió']
function Details({d,p,temp}:{d:Forecast,p:Place,temp:(n:number)=>number}){
 const [m,metric]=useState(0)
 const {hourly:h,daily:a,current:c}=d
 const i=Math.max(0,h.time.findIndex(t=>t.slice(0,13)===c.time.slice(0,13)))
 const unit=['°','%',' km/h'][m]
 const rows=Array.from({length:8},(_,j)=>{
 const k=i+3*j
 return {time:h.time[k].slice(11),v:[temp(h.temperature_2m[k]),h.precipitation_probability[k],Math.round(h.wind_speed_10m[k])][m],icon:conditions(h.weather_code[k],h.is_day[k])[1]}
 })
 return <motion.section initial={{opacity:.4}} animate={{opacity:1}}>
 <div className="panel">
 <div className="flex justify-between flex-wrap gap-3 items-center"><h2>{p.name} · 24 giờ tới</h2><div className="switch">{metrics.map((s,j)=><button aria-pressed={j===m} key={s} onClick={()=>metric(j)}>{s}</button>)}</div></div>
 <div className="scroll"><div className="graph">
 <div className="plot"><ResponsiveContainer width="100%" height={115}><AreaChart data={rows} margin={{left:10,right:10,top:28,bottom:2}}>
 <defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#44f7d3" stopOpacity=".45"/><stop offset="1" stopColor="#44f7d3" stopOpacity="0"/></linearGradient></defs>
 <YAxis hide domain={m===1?[0,100]:['dataMin - 2','dataMax + 1']}/>
 <Tooltip content={({active,payload})=>active&&payload?.length?<span className="tip">{payload[0].payload.time} · {payload[0].value}{unit}</span>:null}/>
 <Area type="monotone" dataKey="v" stroke="#56fcd4" strokeWidth={3} fill="url(#fade)" dot={{r:5,fill:'white',strokeWidth:3}} isAnimationActive={false} label={({x,y,value}:any)=><text x={x} y={y-14} textAnchor="middle" fill="white" fontSize={16} fontWeight="600">{value}{unit}</text>}/>
 </AreaChart></ResponsiveContainer></div>
 <div className="hours">{rows.map(({icon:Icon,time})=><div key={time}><Icon/>{time}</div>)}</div></div></div>
 <div className="stats"><span>Cảm giác {temp(c.apparent_temperature)}°</span><span>Độ ẩm {c.relative_humidity_2m}%</span><span>Gió {c.wind_speed_10m} km/h</span><span>UV {h.uv_index[i]}</span></div></div>
 <h2 className="my-4">Dự báo 7 ngày</h2><div className="week">{a.time.map((t,j)=>{
 const [label,Icon]=conditions(a.weather_code[j])
 return <div key={t} title={label}>{j?['Chủ nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'][new Date(t+'T12:00').getDay()]:'Hôm nay'}<Icon size={36}/><span>{temp(a.temperature_2m_max[j])}° <small>{temp(a.temperature_2m_min[j])}°</small></span></div>
 })}</div></motion.section>
}
function App(){
 const [world,mode]=useState(false),[fav,favorites]=useState(()=>saved('favorites',defaults)),[selected,select]=useState(vn[0]),[f,unit]=useState(()=>saved('fahrenheit',false))
 const pinned=fav.some(p=>id(p)===id(selected))
 const places=world?(pinned?fav:[selected,...fav]):vn
 const {data,failed,retry}=useWeather(places)
 const d=data[id(selected)]
 const temp=(n:number)=>Math.round(f?n*1.8+32:n)
 const kind=d?kindOf(d.current.weather_code,d.current.is_day):null
 const engine=useMemo(()=>new AudioEngine(),[])
 useEffect(()=>{engine.setKind(kind)
 if(import.meta.env.DEV||location.search.includes('debug'))Object.assign(window,{__ambienceLevels:()=>engine.levels(),__ambienceRaw:()=>engine.raw(),__ambienceWanted:()=>kind?Object.keys(mixFor(kind)):[],__wx:()=>places.map(p=>{const c=data[id(p)]?.current;return c?kindOf(c.weather_code,c.is_day):undefined})})},[engine,kind,places,data])
 function choose(p:Place){mode(true);select(p)}
 return <><Ambience kind={kind} onThunder={t=>engine.thunder(t)}/><header><div className="wrap bar"><div className="brand"><Wind/>DarkWeather</div>
 <nav>{['Việt Nam','Thế giới'].map((s,i)=><button key={s} aria-pressed={world===!!i} onClick={()=>i?choose(fav[0]||defaults[0]):(mode(false),select(vn[0]))}>{s}</button>)}</nav>
 <Lookup choose={choose}/><SoundToggle engine={engine}/><div className="units">{['°C','°F'].map((s,i)=><button key={s} aria-pressed={f===!!i} onClick={()=>{unit(!!i);save('fahrenheit',!!i)}}>{s}</button>)}</div></div></header>
 <main className="wrap">
 <div className="title flex items-center justify-between flex-wrap gap-2"><h1>Thời tiết {world?'thế giới':'Việt Nam'}</h1>
 {world&&<button className="star flex gap-2" onClick={()=>{const list=pinned?fav.filter(p=>id(p)!==id(selected)):[selected,...fav];favorites(list);save('favorites',list);if(pinned&&list.length)select(list[0])}}><Star size={20} fill={pinned?'currentColor':'none'}/>{pinned?'Bỏ lưu':'Lưu'} {selected.name}</button>}
 {d&&<span className="stamp">{failed.includes(id(selected))?'Bản lưu':'Cập nhật lúc'} {new Date(d.stamp).toLocaleTimeString('vi',{hour:'2-digit',minute:'2-digit'})}</span>}</div>
 {failed.length>0&&<p role="alert">Không thể cập nhật một số địa điểm. <button onClick={retry}>Thử lại</button></p>}
 <div className="cards">{places.map(p=>{
 const c=data[id(p)]?.current
 const [label,Icon]=conditions(c?.weather_code??0,c?.is_day)
 return <button key={id(p)} className="card" data-wx={c?kindOf(c.weather_code,c.is_day):undefined} aria-pressed={id(p)===id(selected)} onClick={()=>select(p)}>
 <div className="art" style={{backgroundImage:`url(/scenes/${artOf(p)}.webp)`}}/><div className="wx-over"/>
 <div className="relative"><h3>{p.name}</h3>{p.sub&&<div className="sub">{p.sub}</div>}
 {c?<><Icon className="symbol"/><strong>{temp(c.temperature_2m)}°</strong>{label}{world&&' · '+c.time.slice(11)}</>:<div>{failed.includes(id(p))?'Chưa có dữ liệu':'Đang tải…'}</div>}</div></button>
 })}</div>
 {d&&<Details d={d} p={selected} temp={temp}/>}
 <footer>Dữ liệu từ <a href="https://open-meteo.com/">Open-Meteo</a> · Giờ dự báo theo địa phương</footer></main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
