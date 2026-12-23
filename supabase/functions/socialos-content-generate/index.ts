import { createClient } from "npm:@supabase/supabase-js@2";
const cors={ "Access-Control-Allow-Origin":Deno.env.get("APP_ORIGIN")??"https://abhijitbathe1989-svg.github.io","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS" };
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return json({error:"Authentication required"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),apiKey=Deno.env.get("OPENAI_API_KEY");
 if(!url||!anon)return json({error:"Supabase configuration incomplete"},500);
 if(!apiKey)return json({error:"AI provider not configured. Set OPENAI_API_KEY as an Edge Function secret."},503);
 const supabase=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:user,error:userError}=await supabase.auth.getUser();if(userError||!user.user)return json({error:"Invalid session"},401);
 let input:Record<string,unknown>;try{input=await req.json()}catch{return json({error:"Invalid JSON"},400)}
 const platform=String(input.platform??""),brief=String(input.brief??"").trim(),brand=String(input.brand??"").trim();
 if(!["Instagram","Facebook","LinkedIn","YouTube","TikTok"].includes(platform)||!brief||brief.length>4000||!brand||brand.length>120)return json({error:"Provide valid brand, platform and brief (max 4,000 characters)."},400);
 const system="You are a senior social media strategist. Return ONLY JSON with title, body, hashtags (string), cta. Never invent product facts, testimonials, prices, guarantees, health outcomes or offers. Follow platform, format, language and brand voice.";
 try{
  const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model:Deno.env.get("OPENAI_MODEL")??"gpt-4.1-mini",temperature:0.7,response_format:{type:"json_object"},messages:[{role:"system",content:system},{role:"user",content:JSON.stringify({brand,objective:input.objective,platform,format:input.format,tone:input.tone,language:input.language,brief,instruction:"Create one human-review draft."})}]})});
  if(!response.ok){console.error("AI provider status",response.status,(await response.text()).slice(0,400));return json({error:"AI provider request failed",providerStatus:response.status},502)}
  const payload=await response.json(),raw=payload.choices?.[0]?.message?.content;if(typeof raw!=="string")return json({error:"Empty AI response"},502);
  const out=JSON.parse(raw);if(typeof out.title!=="string"||typeof out.body!=="string")return json({error:"Invalid AI response shape"},502);
  return json({title:out.title.slice(0,180),body:out.body.slice(0,8000),hashtags:typeof out.hashtags==="string"?out.hashtags.slice(0,1000):"",cta:typeof out.cta==="string"?out.cta.slice(0,500),usage:payload.usage??null});
 }catch(e){console.error("Generation error",e);return json({error:"Content generation failed"},500)}
});
