import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://abhijitbathe1989-svg.github.io","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const clean=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):"";
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return json({error:"Sign in required"},401);
 const url=Deno.env.get("SUPABASE_URL")||"",anon=Deno.env.get("SUPABASE_ANON_KEY")||"",apiKey=Deno.env.get("OPENAI_API_KEY")||"";
 if(!url||!anon)return json({error:"Supabase configuration unavailable"},503);
 if(!apiKey)return json({error:"AI generation is not configured yet. Add OPENAI_API_KEY to Supabase Edge Function secrets; your drafts and calendar remain usable."},503);
 const db=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:au,error:ae}=await db.auth.getUser();if(ae||!au.user)return json({error:"Invalid session"},401);
 let b:Record<string,unknown>;try{b=await req.json()}catch{return json({error:"Invalid JSON"},400)}
 const businessId=clean(b.businessId,64),platform=clean(b.platform,20),brief=clean(b.brief,4000),format=clean(b.format,40)||"feed_post";
 if(!/^[0-9a-f-]{36}$/i.test(businessId)||!["instagram","facebook","linkedin","youtube","tiktok"].includes(platform)||!brief)return json({error:"Business, platform and campaign brief are required"},400);
 const {data:access,error:accessError}=await db.rpc("get_business_access",{p_business_id:businessId});
 const row=Array.isArray(access)?access[0]:access;
 if(accessError||!row?.owner_id||!row?.permissions?.campaigns)return json({error:"You do not have campaign access to this business"},403);
 const {data:brand}=await db.from("business_profiles").select("business_name,industry,description,target_customer,primary_offer,target_market,currency").eq("id",businessId).maybeSingle();
 const model=Deno.env.get("OPENAI_MODEL")||"gpt-4.1-mini";
 try{
  const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({
   model,temperature:0.7,response_format:{type:"json_object"},
   messages:[
    {role:"system",content:"You are a senior social media strategist. Return only valid JSON with title, body, hashtags (array of strings), and call_to_action. Create one publish-ready draft but do not claim it has been published. Never invent prices, offers, testimonials, product facts, guarantees, health outcomes or legal claims. Respect platform norms, brand voice, audience, language and the brief."},
    {role:"user",content:JSON.stringify({brand:brand||{},platform,format,objective:clean(b.objective,80),tone:clean(b.tone,100),language:clean(b.language,50),brief})}
   ]
  })});
  if(!response.ok){console.error("OpenAI response",response.status);return json({error:"AI provider request failed",providerStatus:response.status},502)}
  const payload=await response.json(),raw=payload.choices?.[0]?.message?.content;
  if(typeof raw!=="string")return json({error:"AI returned an empty response"},502);
  const out=JSON.parse(raw);
  if(typeof out.title!=="string"||typeof out.body!=="string")return json({error:"AI response format was invalid"},502);
  return json({title:out.title.slice(0,180),body:out.body.slice(0,10000),hashtags:Array.isArray(out.hashtags)?out.hashtags.filter((x:unknown)=>typeof x==="string").slice(0,20):[],call_to_action:typeof out.call_to_action==="string"?out.call_to_action.slice(0,500):"",model,usage:payload.usage??null});
 }catch(e){console.error("Generation failed",e);return json({error:"Content generation failed"},502)}
});
