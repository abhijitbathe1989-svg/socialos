import { createClient } from "npm:@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const secret=Deno.env.get("SOCIALOS_WORKER_SECRET");if(!secret||req.headers.get("x-socialos-worker-secret")!==secret)return json({error:"Unauthorized worker"},401);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)return json({error:"Worker configuration incomplete"},500);
 const admin=createClient(url,key,{auth:{persistSession:false}});
 const {data:jobs,error}=await admin.rpc("socialos_claim_publishing_jobs",{p_limit:10});if(error){console.error("Claim failed",error);return json({error:"Unable to claim jobs"},500)}
 const results=[];
 for(const job of jobs??[]){
  // Fail closed: no post is sent until provider adapters, account token retrieval,
  // scopes and platform-specific media rules are configured and integration-tested.
  const reason="Publishing adapter is not configured for this account.";
  await admin.from("socialos_publishing_jobs").update({status:"failed",last_error:reason,locked_at:null,lock_token:null,updated_at:new Date().toISOString()}).eq("id",job.id).eq("lock_token",job.lock_token);
  await admin.from("socialos_publishing_attempts").insert({owner_id:job.owner_id,job_id:job.id,attempt_number:job.attempts,outcome:"failure",error_code:"ADAPTER_NOT_CONFIGURED",error_message:reason});
  results.push({jobId:job.id,status:"failed",reason:"adapter_not_configured"});
 }
 return json({claimed:(jobs??[]).length,results,note:"No posts were sent. Configure and verify provider adapters before live publishing."});
});
