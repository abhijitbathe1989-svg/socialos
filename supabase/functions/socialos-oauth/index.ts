import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const text=(v:unknown,max=3000)=>typeof v==="string"&&v.length<=max?v:null;
const sha256=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)))).map(x=>x.toString(16).padStart(2,"0")).join("");
const randomState=()=>Array.from(crypto.getRandomValues(new Uint8Array(32))).map(x=>x.toString(16).padStart(2,"0")).join("");
const APP_URL=Deno.env.get("SOCIALOS_APP_URL")||"https://abhijitbathe1989-svg.github.io/socialos/marketing-studio.html";
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")||"";
const ANON_KEY=Deno.env.get("SUPABASE_ANON_KEY")||"";
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const cfg=(provider:string)=>{
 const base=SUPABASE_URL.replace(/\/$/,"")+"/functions/v1/socialos-oauth?provider="+encodeURIComponent(provider);
 if(provider==="meta")return {clientId:Deno.env.get("META_APP_ID"),clientSecret:Deno.env.get("META_APP_SECRET"),redirectUri:base,scopes:["ads_read","ads_management","business_management"],authorize:"https://www.facebook.com/"+(Deno.env.get("META_GRAPH_VERSION")||"v21.0")+"/dialog/oauth"};
 if(provider==="google_ads")return {clientId:Deno.env.get("GOOGLE_CLIENT_ID"),clientSecret:Deno.env.get("GOOGLE_CLIENT_SECRET"),redirectUri:base,scopes:["https://www.googleapis.com/auth/adwords"],authorize:"https://accounts.google.com/o/oauth2/v2/auth"};
 if(provider==="google_business")return {clientId:Deno.env.get("GOOGLE_CLIENT_ID"),clientSecret:Deno.env.get("GOOGLE_CLIENT_SECRET"),redirectUri:base,scopes:["https://www.googleapis.com/auth/business.manage"],authorize:"https://accounts.google.com/o/oauth2/v2/auth"};
 if(provider==="youtube")return {clientId:Deno.env.get("GOOGLE_CLIENT_ID"),clientSecret:Deno.env.get("GOOGLE_CLIENT_SECRET"),redirectUri:base,scopes:["https://www.googleapis.com/auth/youtube.upload","https://www.googleapis.com/auth/youtube.readonly"],authorize:"https://accounts.google.com/o/oauth2/v2/auth"};
 if(provider==="linkedin")return {clientId:Deno.env.get("LINKEDIN_CLIENT_ID"),clientSecret:Deno.env.get("LINKEDIN_CLIENT_SECRET"),redirectUri:base,scopes:["r_ads","r_ads_reporting","rw_ads"],authorize:"https://www.linkedin.com/oauth/v2/authorization"};
 if(provider==="tiktok")return {clientId:Deno.env.get("TIKTOK_APP_ID"),clientSecret:Deno.env.get("TIKTOK_APP_SECRET"),redirectUri:base,scopes:[],authorize:"https://business-api.tiktok.com/portal/auth"};
 return null;
};
const redirect=(status:string,provider:string,reason?:string)=>Response.redirect(APP_URL+"?oauth="+encodeURIComponent(status)+"&provider="+encodeURIComponent(provider)+(reason?"&reason="+encodeURIComponent(reason.slice(0,120)):""),303);
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 const url=new URL(req.url),provider=url.searchParams.get("provider")||"";
 if(req.method==="GET"){
  const code=url.searchParams.get("code")||url.searchParams.get("auth_code"),state=url.searchParams.get("state");
  const oauthError=url.searchParams.get("error");
  if(!state)return redirect("error",provider,"missing_state");
  const svc=createClient(SUPABASE_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const consumed=await svc.rpc("socialos_oauth_state_consume",{p_state_hash:await sha256(state)});
  const row=Array.isArray(consumed.data)?consumed.data[0]:null;
  if(consumed.error||!row||row.provider!==provider)return redirect("error",provider,"invalid_or_expired_state");
  if(oauthError||!code)return redirect("error",provider,"authorization_denied");
  const c=cfg(provider);
  if(!c?.clientId||!c.clientSecret)return redirect("error",provider,"provider_app_not_configured");
  try{
   let token:any;
   if(provider==="meta"){
    const version=Deno.env.get("META_GRAPH_VERSION")||"v21.0";
    const p=new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:row.redirect_uri,code});
    const first=await fetch("https://graph.facebook.com/"+version+"/oauth/access_token?"+p.toString());
    token=await first.json();if(!first.ok||!token.access_token)throw new Error("meta_token_exchange_failed");
    const longUrl=new URL("https://graph.facebook.com/"+version+"/oauth/access_token");
    longUrl.search=new URLSearchParams({grant_type:"fb_exchange_token",client_id:c.clientId,client_secret:c.clientSecret,fb_exchange_token:token.access_token}).toString();
    const longRes=await fetch(longUrl);const longToken=await longRes.json();if(longRes.ok&&longToken.access_token)token=longToken;
   }else if(provider==="google_ads"||provider==="google_business"||provider==="youtube"){
    const body=new URLSearchParams({grant_type:"authorization_code",client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:row.redirect_uri,code});
    const res=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});token=await res.json();if(!res.ok||!token.access_token)throw new Error("google_token_exchange_failed");
   }else if(provider==="linkedin"){
    const body=new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:row.redirect_uri,client_id:c.clientId,client_secret:c.clientSecret});
    const res=await fetch("https://www.linkedin.com/oauth/v2/accessToken",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});token=await res.json();if(!res.ok||!token.access_token)throw new Error("linkedin_token_exchange_failed");
   }else if(provider==="tiktok"){
    const res=await fetch("https://business-api.tiktok.com/open_api/v1.3/oauth2/access_token/",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({app_id:c.clientId,secret:c.clientSecret,auth_code:code,grant_type:"authorized_code"})});
    const result=await res.json();if(!res.ok||result?.code!==0||!result?.data?.access_token)throw new Error("tiktok_token_exchange_failed");
    token={...result.data,access_token:result.data.access_token,refresh_token:result.data.refresh_token||null};
   }else return redirect("error",provider,"unsupported_provider");
   const accessToken=text(token.access_token,10000);if(!accessToken)throw new Error("provider_returned_no_access_token");
   const scopes=typeof token.scope==="string"?token.scope.split(/[ ,]+/).filter(Boolean):c.scopes;
   const expires=Number(token.expires_in||0),expiresAt=expires>0?new Date(Date.now()+expires*1000).toISOString():null;
   const saved=await svc.rpc("socialos_oauth_tokens_save",{p_owner_id:row.owner_id,p_business_id:row.business_id,p_provider:provider,p_token_payload:token,p_scopes:scopes,p_external_account_id:Array.isArray(token.advertiser_ids)?token.advertiser_ids.join(","):null,p_expires_at:expiresAt});
   if(saved.error)throw new Error("secure_token_storage_failed");
   return redirect("success",provider);
  }catch(e){return redirect("error",provider,e instanceof Error?e.message:"token_exchange_failed");}
 }
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 if(!SUPABASE_URL||!ANON_KEY||!SERVICE_KEY)return json({error:"OAuth backend is not configured"},503);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return json({error:"Authentication required"},401);
 const userClient=createClient(SUPABASE_URL,ANON_KEY,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await userClient.auth.getUser();if(authError||!authData.user)return json({error:"Invalid session"},401);
 let body:any;try{body=await req.json()}catch{return json({error:"Invalid JSON"},400)}
 if(body?.action!=="start")return json({error:"Unsupported action"},400);
 const p=text(body.provider,40),businessId=text(body.businessId,64);
 if(!p||!businessId||! /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(businessId))return json({error:"Valid provider and businessId required"},400);
 const c=cfg(p);if(!c)return json({error:"OAuth adapter is not supported"},400);
 if(!c.clientId||!c.clientSecret)return json({error:"Provider developer app credentials are not configured in Supabase Edge Function secrets",provider:p},409);
 const {data:access,error:accessError}=await userClient.rpc("get_business_access",{p_business_id:businessId});
 const membership=Array.isArray(access)?access[0]:access;
 if(accessError||!membership?.owner_id||!["owner","admin"].includes(membership.role))return json({error:"Only business owners and admins can connect provider accounts"},403);
 const state=randomState(),stateHash=await sha256(state),svc=createClient(SUPABASE_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const saved=await svc.rpc("socialos_oauth_state_create",{p_state_hash:stateHash,p_owner_id:authData.user.id,p_business_id:businessId,p_provider:p,p_redirect_uri:c.redirectUri,p_code_verifier:null});
 if(saved.error)return json({error:"Could not create secure OAuth state"},500);
 const authUrl=new URL(c.authorize);
 if(p==="tiktok"){authUrl.searchParams.set("app_id",c.clientId);authUrl.searchParams.set("state",state);}
 else{
  authUrl.searchParams.set("client_id",c.clientId);authUrl.searchParams.set("redirect_uri",c.redirectUri);authUrl.searchParams.set("response_type","code");authUrl.searchParams.set("state",state);
  authUrl.searchParams.set("scope",c.scopes.join(" "));
  if(p.startsWith("google_")||p==="youtube"){authUrl.searchParams.set("access_type","offline");authUrl.searchParams.set("prompt","consent");}
  if(p==="meta")authUrl.searchParams.set("auth_type","rerequest");
 }
 return json({authUrl:authUrl.toString(),provider:p,expiresInSeconds:600});
});
