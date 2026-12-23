import { createClient } from "npm:@supabase/supabase-js@2";
import { unzipSync, strFromU8 } from "npm:fflate@0.8.2";

const PROJECT_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VINTAGE = 2025;
const BASE = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/";
const HEADERS = { "apikey": SERVICE_KEY, "Authorization": "Bearer " + SERVICE_KEY, "Content-Type": "application/json" };
const STATE_FIPS: Record<string,string> = {
 AL:"01",AK:"02",AZ:"04",AR:"05",CA:"06",CO:"08",CT:"09",DE:"10",DC:"11",FL:"12",GA:"13",HI:"15",ID:"16",IL:"17",IN:"18",IA:"19",KS:"20",KY:"21",LA:"22",ME:"23",MD:"24",MA:"25",MI:"26",MN:"27",MS:"28",MO:"29",MT:"30",NE:"31",NV:"32",NH:"33",NJ:"34",NM:"35",NY:"36",NC:"37",ND:"38",OH:"39",OK:"40",OR:"41",PA:"42",RI:"44",SC:"45",SD:"46",TN:"47",TX:"48",UT:"49",VT:"50",VA:"51",WA:"53",WV:"54",WI:"55",WY:"56",PR:"72"
};
const STATE_NAMES: Record<string,string> = { "01":"Alabama","02":"Alaska","04":"Arizona","05":"Arkansas","06":"California","08":"Colorado","09":"Connecticut","10":"Delaware","11":"District of Columbia","12":"Florida","13":"Georgia","15":"Hawaii","16":"Idaho","17":"Illinois","18":"Indiana","19":"Iowa","20":"Kansas","21":"Kentucky","22":"Louisiana","23":"Maine","24":"Maryland","25":"Massachusetts","26":"Michigan","27":"Minnesota","28":"Mississippi","29":"Missouri","30":"Montana","31":"Nebraska","32":"Nevada","33":"New Hampshire","34":"New Jersey","35":"New Mexico","36":"New York","37":"North Carolina","38":"North Dakota","39":"Ohio","40":"Oklahoma","41":"Oregon","42":"Pennsylvania","44":"Rhode Island","45":"South Carolina","46":"South Dakota","47":"Tennessee","48":"Texas","49":"Utah","50":"Vermont","51":"Virginia","53":"Washington","54":"West Virginia","55":"Wisconsin","56":"Wyoming","72":"Puerto Rico" };
const DATASETS = [
 {type:"state",file:"2025_Gaz_state_national.zip",member:"2025_gaz_state_national.txt"},
 {type:"county",file:"2025_Gaz_counties_national.zip",member:"2025_gaz_counties_national.txt"},
 {type:"place",file:"2025_Gaz_place_national.zip",member:"2025_gaz_place_national.txt"},
 {type:"zcta",file:"2025_Gaz_zcta_national.zip",member:"2025_gaz_zcta_national.txt"},
 {type:"metro",file:"2025_Gaz_cbsa_national.zip",member:"2025_gaz_cbsa_national.txt"}
];
function csvRows(txt:string){const lines=txt.replace(/^\uFEFF/,"").trim().split(/\r?\n/);const headers=lines.shift()!.split("|").map(x=>x.trim().toUpperCase());return lines.filter(Boolean).map(line=>{const vals=line.split("|");const o:Record<string,string>={};headers.forEach((h,i)=>o[h]=(vals[i]??"").trim());return o;});}
function num(v:string|undefined){if(!v||v==="")return null;const n=Number(v);return Number.isFinite(n)?n:null;}
async function rest(path:string,init:RequestInit={}){const r=await fetch(PROJECT_URL+"/rest/v1/"+path,{...init,headers:{...HEADERS,...(init.headers||{})}});if(!r.ok)throw new Error("Supabase REST "+r.status+": "+(await r.text()).slice(0,500));return r;}
async function logStatus(status:string,count:number,error:string|null=null){await rest("socialos_geo_import_log?on_conflict=dataset_key",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({dataset_key:"census-gazetteer-2025",status,imported_count:count,error_message:error,started_at:new Date().toISOString(),completed_at:status==="complete"?new Date().toISOString():null})});}
Deno.serve(async (req:Request)=>{
 const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response(JSON.stringify({error:"POST required"}),{status:405,headers:cors});
 if(!SERVICE_KEY)return new Response(JSON.stringify({error:"Server service key is not configured"}),{status:500,headers:cors});
 let imported=0;
 try{
  const authHeader=req.headers.get("Authorization");
  const anonKey=Deno.env.get("SUPABASE_ANON_KEY");
  if(!authHeader||!anonKey)return new Response(JSON.stringify({error:"Authentication required"}),{status:401,headers:cors});
  const authClient=createClient(PROJECT_URL,anonKey,{global:{headers:{Authorization:authHeader}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:authData,error:authError}=await authClient.auth.getUser();
  if(authError||!authData.user)return new Response(JSON.stringify({error:"Invalid session"}),{status:401,headers:cors});
  const {data:isPlatformAdmin,error:adminError}=await authClient.rpc("is_socialos_platform_admin");
  if(adminError)return new Response(JSON.stringify({error:"Authorization check unavailable"}),{status:503,headers:cors});
  if(!isPlatformAdmin)return new Response(JSON.stringify({error:"Platform administrator access required"}),{status:403,headers:cors});

  const check=await rest("socialos_geo_import_log?dataset_key=eq.census-gazetteer-2025&select=status,imported_count");
  const existing=await check.json();
  if(existing?.[0]?.status==="complete")return new Response(JSON.stringify({status:"already_imported",imported_count:existing[0].imported_count,vintage:VINTAGE}),{headers:cors});
  await logStatus("running",0);
  for(const ds of DATASETS){
   const response=await fetch(BASE+ds.file);
   if(!response.ok)throw new Error("Census download failed for "+ds.file+": HTTP "+response.status);
   const zipped=new Uint8Array(await response.arrayBuffer());
   const files=unzipSync(zipped);
   const entry=files[ds.member] || Object.entries(files).find(([k])=>k.toLowerCase().endsWith(".txt"))?.[1];
   if(!entry)throw new Error("No text file found in "+ds.file);
   const rows=csvRows(strFromU8(entry));
   if(rows.length===0)throw new Error("No rows found in "+ds.file);
   const batch=[];
   for(const row of rows){
    const geoid=row.GEOID||"";
    const name=row.NAME||"";
    if(!geoid||!name)continue;
    const postal=row.USPS||"";
    const stateFips=STATE_FIPS[postal] || (ds.type==="state"?geoid.slice(0,2):ds.type==="county"||ds.type==="place"?geoid.slice(0,2):null);
    const stateName=ds.type==="state"?name:(stateFips?STATE_NAMES[stateFips]||null:null);
    const countyFips=ds.type==="county"?geoid.slice(2):null;
    batch.push({
     geo_key:ds.type+":"+geoid,geoid,geo_type:ds.type,name,
     state_fips:stateFips,state_name:stateName,
     county_fips:countyFips,county_name:ds.type==="county"?name:null,
     latitude:num(row.INTPTLAT),longitude:num(row.INTPTLONG),
     source_vintage:VINTAGE,source_url:BASE+ds.file,updated_at:new Date().toISOString()
    });
   }
   for(let i=0;i<batch.length;i+=500){
    await rest("socialos_geo_areas?on_conflict=geo_key",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(batch.slice(i,i+500))});
    imported+=batch.slice(i,i+500).length;
   }
   await logStatus("running",imported);
  }
  await logStatus("complete",imported);
  return new Response(JSON.stringify({status:"complete",imported_count:imported,vintage:VINTAGE,coverage:["states","counties","incorporated places and census-designated places","ZIP Code Tabulation Areas","metro and micropolitan statistical areas"],source:"U.S. Census Bureau 2025 Gazetteer Files"}),{headers:cors});
 }catch(e){
  const message=e instanceof Error?e.message:String(e);
  try{await logStatus("failed",imported,message)}catch{}
  return new Response(JSON.stringify({status:"failed",imported_count:imported,error:message}),{status:500,headers:cors});
 }
});