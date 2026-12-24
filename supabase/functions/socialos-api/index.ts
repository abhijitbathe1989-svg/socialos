import { createClient } from "npm:@supabase/supabase-js@2";
const defaultOrigins = ["https://abhijitbathe1989-svg.github.io"];
const configuredOrigins = Deno.env.get("APP_ORIGINS") ?? Deno.env.get("APP_ORIGIN");
const allowedOrigins = new Set(
 (configuredOrigins ? configuredOrigins.split(",") : defaultOrigins)
  .map((origin) => origin.trim())
  .filter(Boolean),
);
const corsHeaders = (origin: string | null): Record<string,string> => ({
 ...(origin && allowedOrigins.has(origin) ? {"Access-Control-Allow-Origin":origin} : {}),
 "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
 "Access-Control-Allow-Methods":"POST, OPTIONS",
 "Vary":"Origin",
});
const json = (v: unknown, status=200, origin: string | null=null) =>
 new Response(JSON.stringify(v),{status,headers:{...corsHeaders(origin),"Content-Type":"application/json","Cache-Control":"no-store"}});
const s = (v: unknown, n=500): string|null => typeof v==="string" && v.trim().length>0 && v.trim().length<=n ? v.trim() : null;
const uuid = (v: unknown): v is string => typeof v==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
Deno.serve(async (req: Request) => {
 const origin=req.headers.get("Origin");
 const respond=(value: unknown,status=200)=>json(value,status,origin);
 const cors=corsHeaders(origin);
 if(req.method==="OPTIONS") return new Response(null,{status:origin&&!allowedOrigins.has(origin)?403:204,headers:cors});
 if(req.method!=="POST") return respond({error:"Method not allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_ANON_KEY"), auth=req.headers.get("Authorization");
 if(!url||!key||!auth?.startsWith("Bearer ")) return respond({error:"Authentication required"},401);
 const db=createClient(url,key,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:au,error:ae}=await db.auth.getUser(); if(ae||!au.user) return respond({error:"Invalid session"},401);
 let owner=au.user.id;
 if(Number(req.headers.get("content-length")||0)>32768) return respond({error:"Request too large"},413);
 let b:Record<string,unknown>; try {const x=await req.json();if(!x||typeof x!=="object"||Array.isArray(x))return respond({error:"Expected JSON object"},400);b=x as Record<string,unknown>}catch{return respond({error:"Invalid JSON"},400)}
 const a=s(b.action,60); if(!a)return respond({error:"action required"},400);
 if(a==="business.list"){const {data,error}=await db.rpc("list_accessible_businesses");if(error)return respond({error:"Could not load businesses",code:error.code},400);return respond({data:data||[]})}
 if(a==="business.create"){const name=s(b.businessName,160),slug=s(b.slug,80),market=s(b.targetMarket,10)||"US";if(!name||name.length<2)return respond({error:"Business name is required"},400);if(!slug||!/^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/.test(slug))return respond({error:"Invalid storefront slug"},400);if(!["US","IN","UK","CA","AU","GLOBAL"].includes(market))return respond({error:"Unsupported market"},400);const {data,error}=await db.from("business_profiles").insert({owner_id:owner,business_name:name,slug,industry:s(b.industry,80)||"other",target_market:market,country_code:s(b.countryCode,2)?.toUpperCase()||"US",currency:s(b.currency,3)?.toUpperCase()||"USD",timezone:s(b.timezone,80)||"America/New_York",description:s(b.description,2000),target_customer:s(b.targetCustomer,500),primary_offer:s(b.primaryOffer,500),average_order_value:typeof b.averageOrderValue==="number"&&b.averageOrderValue>=0?b.averageOrderValue:null,gross_margin_pct:typeof b.grossMarginPct==="number"&&b.grossMarginPct>=0&&b.grossMarginPct<=100?b.grossMarginPct:null,monthly_marketing_budget:0}).select("id,business_name,slug,target_market,country_code,currency").single();if(error)return respond({error:error.code==="23505"?"That slug is already taken":"Business creation failed",code:error.code},400);return respond({data},201)}
 if(a==="team.accept"){
  const token=s(b.token,256);if(!token||token.length<40)return respond({error:"Valid invitation token required"},400);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token)))).map(x=>x.toString(16).padStart(2,"0")).join("");
  const {data,error}=await db.rpc("accept_business_invitation",{p_token_hash:hash});
  if(error)return respond({error:error.message?.includes("invalid")||error.message?.includes("expired")?"Invitation is invalid, expired, already used, or belongs to another email":"Could not accept invitation"},400);
  return respond({data,notice:"Invitation accepted. Your role-based workspace access is now active."});
 }
 const business=b.businessId;if(!uuid(business))return respond({error:"Valid businessId required"},400);
 const {data:accessRows,error:accessError}=await db.rpc("get_business_access",{p_business_id:business});
 const access=Array.isArray(accessRows)?accessRows[0]:accessRows;
 if(accessError||!access?.owner_id)return respond({error:"You do not have access to this business"},403);
 owner=access.owner_id;

 if(a==="lead.list"){const {data,error}=await db.from("leads").select("id,full_name,email,phone,source,stage,estimated_value,next_follow_up_at,notes,created_at").eq("business_id",business).order("created_at",{ascending:false}).limit(100);if(error)return respond({error:"Could not load leads",code:error.code},400);return respond({data})}
 if(a==="campaign.list"){const {data,error}=await db.from("campaigns").select("id,name,channel,status,daily_budget,total_budget,offer,audience,created_at").eq("business_id",business).order("created_at",{ascending:false}).limit(100);if(error)return respond({error:"Could not load campaigns",code:error.code},400);return respond({data})}
 if(a==="product.list"){const {data,error}=await db.from("products").select("id,name,description,sku,price,unit_cost,stock_quantity,is_active,catalogue_type,currency,is_published,created_at").eq("business_id",business).order("created_at",{ascending:false}).limit(100);if(error)return respond({error:"Could not load listings",code:error.code},400);return respond({data})}
 if(a==="lead.create"){const name=s(b.fullName,160),email=s(b.email,254),phone=s(b.phone,40);if(!name&&!email&&!phone)return respond({error:"Provide a name, email or phone"},400);const consent=["unknown","granted","withdrawn","not_required"].includes(String(b.consentStatus))?String(b.consentStatus):"unknown";const {data,error}=await db.from("leads").insert({owner_id:owner,business_id:business,full_name:name,email,phone,source:s(b.source,80)||"manual",stage:"new",estimated_value:typeof b.estimatedValue==="number"&&b.estimatedValue>=0?b.estimatedValue:0,consent_status:consent,consent_recorded_at:consent==="granted"?new Date().toISOString():null,notes:s(b.notes,2000)}).select("id,full_name,email,phone,source,stage,created_at").single();if(error)return respond({error:"Lead creation failed",code:error.code},400);return respond({data,automation:"follow-up task created by database trigger"},201)}
 if(a==="lead.update"){if(!uuid(b.leadId))return respond({error:"Valid leadId required"},400);const stages=["new","contacted","qualified","quoted","won","lost"];const stage=s(b.stage,30);if(stage&&!stages.includes(stage))return respond({error:"Unsupported lead stage"},400);const patch:Record<string,unknown>={updated_at:new Date().toISOString()};if(stage)patch.stage=stage;if(b.nextFollowUpAt!==undefined){if(b.nextFollowUpAt===null||b.nextFollowUpAt==="")patch.next_follow_up_at=null;else{const dt=new Date(String(b.nextFollowUpAt));if(!Number.isFinite(dt.getTime()))return respond({error:"Invalid follow-up date"},400);patch.next_follow_up_at=dt.toISOString()}}if(Object.keys(patch).length===1)return respond({error:"No lead changes supplied"},400);const {data,error}=await db.from("leads").update(patch).eq("id",b.leadId).eq("business_id",business).select("id,full_name,stage,next_follow_up_at").maybeSingle();if(error)return respond({error:"Lead update failed",code:error.code},400);if(!data)return respond({error:"Lead not found"},404);if(b.nextFollowUpAt!==undefined){const {error:taskError}=await db.from("tasks").update({due_at:patch.next_follow_up_at}).eq("business_id",business).eq("source_type","lead").eq("source_id",b.leadId).eq("status","open");if(taskError)return respond({error:"Lead saved but follow-up task could not be synchronized",code:taskError.code},409)}await db.from("audit_events").insert({owner_id:owner,business_id:business,actor_type:"user",event_type:"lead.updated",entity_type:"lead",entity_id:data.id,summary:"Lead stage or follow-up date updated"});return respond({data})}
 if(a==="product.create"){const name=s(b.name,180),price=b.price,cost=typeof b.unitCost==="number"&&b.unitCost>=0?b.unitCost:0,catalogueType=s(b.catalogueType,20)||"service",currency=(s(b.currency,3)||"INR").toUpperCase(),stock=b.stockQuantity===null||b.stockQuantity===undefined?null:b.stockQuantity;if(!name||typeof price!=="number"||price<0||!["product","service"].includes(catalogueType)||!/^[A-Z]{3}$/.test(currency)||!(stock===null||(Number.isInteger(stock)&&stock>=0)))return respond({error:"Valid name, price, listing type, ISO currency and stock quantity required"},400);const imageUrl=b.imageUrl===null||b.imageUrl===undefined||b.imageUrl===""?null:s(b.imageUrl,1000);if(imageUrl&&(!imageUrl.startsWith("https://")||imageUrl.length>1000))return respond({error:"Product image must use HTTPS"},400);const publish=catalogueType==="product"&&b.publish===true;const {data,error}=await db.from("products").insert({owner_id:owner,business_id:business,name,description:s(b.description,2000),sku:s(b.sku,80),price,unit_cost:cost,stock_quantity:stock,catalogue_type:catalogueType,currency,is_published:publish,image_url:catalogueType==="product"?imageUrl:null}).select("id,name,price,unit_cost,description,catalogue_type,currency,is_published,stock_quantity").single();if(error)return respond({error:"Listing creation failed",code:error.code},400);return respond({data},201)}
 if(a==="campaign.create"){const name=s(b.name,160),channel=s(b.channel,40),channels=["organic","meta","google","whatsapp","email","sms","linkedin","tiktok","referral","offline","other"];if(!name||!channel||!channels.includes(channel))return respond({error:"Valid campaign name and channel required"},400);const {data,error}=await db.from("campaigns").insert({owner_id:owner,business_id:business,name,channel,objective:s(b.objective,80)||"leads",status:"draft",daily_budget:typeof b.dailyBudget==="number"&&b.dailyBudget>=0?b.dailyBudget:0,total_budget:typeof b.totalBudget==="number"&&b.totalBudget>=0?b.totalBudget:0,offer:s(b.offer,500),audience:s(b.audience,500),landing_url:s(b.landingUrl,1000)}).select("id,name,channel,status,daily_budget,total_budget").single();if(error)return respond({error:"Campaign creation failed",code:error.code},400);return respond({data},201)}
 if(a==="dashboard.summary"){const [biz,camps,profit,leads,orders,tasks]=await Promise.all([db.from("business_profiles").select("id,business_name,currency,target_market,monthly_marketing_budget").eq("id",business).maybeSingle(),db.from("campaign_profitability").select("*").eq("business_id",business).order("contribution_profit",{ascending:false}).limit(20),db.from("business_profitability").select("*").eq("business_id",business).maybeSingle(),db.from("leads").select("id",{count:"exact",head:true}).eq("business_id",business),db.from("orders").select("id",{count:"exact",head:true}).eq("business_id",business),db.from("tasks").select("id,title,status,priority,due_at,task_type").eq("business_id",business).neq("status","done").order("due_at",{ascending:true}).limit(20)]);const err=[biz,camps,profit,leads,orders,tasks].find(x=>x.error);if(err?.error)return respond({error:"Dashboard load failed",code:err.error.code},400);if(!biz.data)return respond({error:"Business not found"},404);return respond({business:biz.data,campaignProfitability:camps.data,businessProfitability:profit.data,leadCount:leads.count||0,orderCount:orders.count||0,openTasks:tasks.data||[],profitRule:"Revenue - variable costs - marketing spend. Cash collected shown separately."})}
 if(a==="task.complete"){if(!uuid(b.taskId))return respond({error:"Valid taskId required"},400);const {data,error}=await db.from("tasks").update({status:"done",completed_at:new Date().toISOString()}).eq("id",b.taskId).eq("business_id",business).select("id,status,completed_at").maybeSingle();if(error)return respond({error:"Task update failed",code:error.code},400);if(!data)return respond({error:"Task not found"},404);return respond({data})}

 if(a==="analytics.overview"){
  const [biz,profit,camps,leadRows,orderRows]=await Promise.all([
   db.from("business_profiles").select("id,business_name,currency,timezone").eq("id",business).maybeSingle(),
   db.from("business_profitability").select("*").eq("business_id",business).eq("owner_id",owner).maybeSingle(),
   db.from("campaign_profitability").select("*").eq("business_id",business).eq("owner_id",owner).order("spend",{ascending:false}).limit(100),
   db.from("leads").select("id,stage,source,created_at,estimated_value").eq("business_id",business).order("created_at",{ascending:false}).limit(1000),
   db.from("orders").select("id,status,total,cash_collected,variable_cost,created_at").eq("business_id",business).order("created_at",{ascending:false}).limit(1000)
  ]);
  const err=[biz,profit,camps,leadRows,orderRows].find(x=>x.error);if(err?.error)return respond({error:"Analytics load failed",code:err.error.code},400);
  if(!biz.data)return respond({error:"Business not found"},404);
  const validOrders=(orderRows.data||[]).filter(x=>!["cancelled","refunded"].includes(x.status));
  const spend=(camps.data||[]).reduce((n,x)=>n+Number(x.spend||0),0);
  const marketingRevenue=(camps.data||[]).reduce((n,x)=>n+Number(x.revenue||0),0);
  const stageCounts={};for(const x of leadRows.data||[])stageCounts[x.stage]=(stageCounts[x.stage]||0)+1;
  const months={};for(const x of validOrders){const m=String(x.created_at||"").slice(0,7);if(!m)continue;months[m]??={month:m,booked:0,cash:0,orders:0};months[m].booked+=Number(x.total||0);months[m].cash+=Number(x.cash_collected||0);months[m].orders++;}
  const booked=Number(profit.data?.booked_revenue||0),cash=Number(profit.data?.cash_collected||0);
  return respond({business:biz.data,metrics:{leadCount:(leadRows.data||[]).length,orderCount:validOrders.length,bookedRevenue:booked,cashCollected:cash,outstanding:Math.max(0,booked-cash),variableCosts:Number(profit.data?.variable_costs||0),grossContribution:Number(profit.data?.gross_contribution||0),marketingSpend:spend,marketingRevenue,marketingRoiPct:spend>0?((marketingRevenue-spend)/spend)*100:null,leadToOrderPct:(leadRows.data||[]).length?validOrders.length/(leadRows.data||[]).length*100:0},leadStages:stageCounts,campaigns:camps.data||[],monthly:Object.values(months).sort((x,y)=>x.month.localeCompare(y.month)),dataNote:"Marketing ROI uses campaign_metrics attributed revenue and spend. Results are only as complete as the metrics entered or synced."});
 }
 if(a==="campaign.metric.create"){
  const campaignId=b.campaignId,metricDate=s(b.metricDate,10)||new Date().toISOString().slice(0,10);
  if(!uuid(campaignId)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(metricDate))return respond({error:"Valid campaignId and metricDate required"},400);
  const {data:campaign,error:ce}=await db.from("campaigns").select("id").eq("id",campaignId).eq("business_id",business).maybeSingle();
  if(ce||!campaign)return respond({error:"Campaign not found"},404);
  const nums=["spend","impressions","clicks","leads","orders","revenue","variableCosts","cashCollected"];
  for(const k of nums){const v=Number(b[k]??0);if(!Number.isFinite(v)||v<0)return respond({error:"Metric values must be non-negative numbers"},400);}
  const {data,error}=await db.from("campaign_metrics").insert({owner_id:owner,business_id:business,campaign_id:campaignId,metric_date:metricDate,spend:Number(b.spend||0),impressions:Math.trunc(Number(b.impressions||0)),clicks:Math.trunc(Number(b.clicks||0)),leads:Math.trunc(Number(b.leads||0)),orders:Math.trunc(Number(b.orders||0)),revenue:Number(b.revenue||0),variable_costs:Number(b.variableCosts||0),cash_collected:Number(b.cashCollected||0)}).select("id,metric_date,spend,leads,orders,revenue,cash_collected").single();
  if(error)return respond({error:"Campaign metric save failed",code:error.code},400);
  await db.from("audit_events").insert({owner_id:owner,business_id:business,actor_type:"user",event_type:"campaign.metrics.created",entity_type:"campaign",entity_id:campaignId,summary:"Campaign performance metrics recorded"});
  return respond({data},201);
 }
 if(a==="automation.list"){
  if(access.role!=="owner"&&access.role!=="admin")return respond({rules:[],runs:[],approvals:[],accessDenied:true,executionEnabled:false});
  const [rules,runs,approvals]=await Promise.all([
   db.from("automation_rules").select("id,name,trigger_event,conditions,actions,is_enabled,requires_approval,last_run_at,created_at").eq("business_id",business).order("created_at",{ascending:false}).limit(100),
   db.from("agent_runs").select("id,agent_key,input_summary,output_json,status,model,estimated_cost,created_at").eq("business_id",business).order("created_at",{ascending:false}).limit(30),
   db.from("approvals").select("id,action_type,payload,status,requested_at,decided_at,expires_at").eq("business_id",business).order("requested_at",{ascending:false}).limit(50)
  ]);
  const err=[rules,runs,approvals].find(x=>x.error);if(err?.error)return respond({error:"Automation workspace load failed",code:err.error.code},400);
  return respond({rules:rules.data||[],runs:runs.data||[],approvals:approvals.data||[],executionEnabled:false,notice:"Rules can be configured and reviewed. Scheduled/event execution and external actions are not enabled in this release."});
 }
 if(a==="automation.create"){
  if(access.role!=="owner"&&access.role!=="admin")return respond({error:"Only owners and admins can configure automation"},403);
  const name=s(b.name,120),trigger=s(b.triggerEvent,80),allowed=["lead.created","lead.stage_changed","order.created","payment.received","task.overdue","campaign.metric_recorded","schedule.daily","schedule.weekly"];
  if(!name||!trigger||!allowed.includes(trigger))return respond({error:"Valid rule name and trigger are required"},400);
  const actions=Array.isArray(b.actions)?b.actions.slice(0,10):[];
  const conditions=b.conditions&&typeof b.conditions==="object"&&!Array.isArray(b.conditions)?b.conditions:{};
  const {data,error}=await db.from("automation_rules").insert({owner_id:owner,business_id:business,name,trigger_event:trigger,conditions,actions,is_enabled:false,requires_approval:true}).select("id,name,trigger_event,conditions,actions,is_enabled,requires_approval,created_at").single();
  if(error)return respond({error:"Automation rule save failed",code:error.code},400);
  await db.from("audit_events").insert({owner_id:owner,business_id:business,actor_type:"user",event_type:"automation.rule.created",entity_type:"automation_rule",entity_id:data.id,summary:"Automation rule created in disabled state"});
  return respond({data,notice:"Saved disabled. Enablement does not execute actions until the automation runtime is deployed."},201);
 }
 if(a==="automation.toggle"){
  if(access.role!=="owner"&&access.role!=="admin")return respond({error:"Only owners and admins can change automation"},403);
  if(!uuid(b.ruleId)||typeof b.enabled!=="boolean")return respond({error:"Valid ruleId and enabled value required"},400);
  const {data,error}=await db.from("automation_rules").update({is_enabled:b.enabled,requires_approval:true,updated_at:new Date().toISOString()}).eq("id",b.ruleId).eq("business_id",business).select("id,name,is_enabled,requires_approval").maybeSingle();
  if(error||!data)return respond({error:"Rule not found or could not be updated",code:error?.code},404);
  await db.from("audit_events").insert({owner_id:owner,business_id:business,actor_type:"user",event_type:"automation.rule.toggled",entity_type:"automation_rule",entity_id:data.id,summary:b.enabled?"Automation rule enabled (execution runtime pending)":"Automation rule disabled"});
  return respond({data,executionEnabled:false});
 }
 if(a==="approval.decide"){
  if(access.role!=="owner"&&access.role!=="admin")return respond({error:"Only owners and admins can decide approvals"},403);
  if(!uuid(b.approvalId)||!["approved","rejected"].includes(String(b.decision)))return respond({error:"Valid approvalId and decision required"},400);
  const {data,error}=await db.from("approvals").update({status:b.decision,decided_at:new Date().toISOString()}).eq("id",b.approvalId).eq("business_id",business).eq("status","pending").select("id,action_type,status,decided_at").maybeSingle();
  if(error||!data)return respond({error:"Pending approval not found",code:error?.code},404);
  await db.from("audit_events").insert({owner_id:owner,business_id:business,actor_type:"user",event_type:"approval.decided",entity_type:"approval",entity_id:data.id,summary:"Approval "+b.decision+"; no external action was executed"});
  return respond({data,executed:false,notice:"Decision recorded only. No external message, publishing, payment or other action was executed."});
 }
 if(a==="team.list"){
  if(access.role!=="owner"&&access.role!=="admin"){
   const {data,error}=await db.from("business_team_members").select("id,invite_email,role,permissions,status,invite_expires_at,invited_at,created_at").eq("business_id",business).eq("invited_user_id",au.user.id).limit(1);
   if(error)return respond({error:"Team access load failed",code:error.code},400);
   return respond({data:data||[],accessRole:access.role,canManageTeam:false,memberAccessEnabled:true});
  }
  const {data,error}=await db.from("business_team_members").select("id,invite_email,role,permissions,status,invite_expires_at,invited_at,created_at,updated_at").eq("business_id",business).eq("owner_id",owner).order("created_at",{ascending:false}).limit(100);
  if(error)return respond({error:"Team load failed",code:error.code},400);
  return respond({data:data||[],accessRole:access.role,canManageTeam:true,invitationDeliveryEnabled:false,memberAccessEnabled:true,notice:"Invitations use secure links. Send the copied link to the exact invited email address; email delivery is not configured."});
 }
 if(a==="team.invite"){
  if(access.role!=="owner"&&access.role!=="admin")return respond({error:"Only owners and admins can invite team members"},403);
  const email=s(b.email,254)?.toLowerCase(),role=s(b.role,20)||"viewer",roles=["admin","manager","sales","marketing","finance","support","viewer"];
  if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!roles.includes(role))return respond({error:"Valid email and team role required"},400);
  if(role==="admin"&&access.role!=="owner")return respond({error:"Only the business owner can invite another admin"},403);
  const allowedPermissionKeys=["crm","tasks","campaigns","services","analytics","finance"];const requestedPerms=b.permissions&&typeof b.permissions==="object"&&!Array.isArray(b.permissions)?b.permissions:{};const perms:Record<string,boolean>={};for(const [k,v] of Object.entries(requestedPerms)){if(!allowedPermissionKeys.includes(k)||typeof v!=="boolean")return respond({error:"Only boolean business permissions can be customized; team/security permissions are reserved for owners and admins"},400);perms[k]=v;}
  const rawToken=Array.from(crypto.getRandomValues(new Uint8Array(32))).map(x=>x.toString(16).padStart(2,"0")).join("");
  const tokenHash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(rawToken)))).map(x=>x.toString(16).padStart(2,"0")).join("");
  const expires=new Date(Date.now()+7*24*60*60*1000).toISOString();
  const {data,error}=await db.from("business_team_members").insert({owner_id:owner,business_id:business,invite_email:email,role,permissions:perms,status:"invited",invitation_token_hash:tokenHash,invite_expires_at:expires}).select("id,invite_email,role,permissions,status,invite_expires_at,created_at").single();
  if(error)return respond({error:error.code==="23505"?"This email already has an active team record":"Team invitation could not be created",code:error.code},400);
  await db.from("audit_events").insert({owner_id:owner,business_id:business,actor_type:"user",event_type:"team.invitation.created",entity_type:"team_member",entity_id:data.id,summary:"Secure team invitation created for "+email});
  const inviteLink="https://abhijitbathe1989-svg.github.io/socialos/?invite="+rawToken;
  return respond({data,inviteLink,invitationSent:false,notice:"Invitation link created; valid for 7 days and usable only by the invited email address. Copy and send it securely. No email was sent by SocialOS."},201);
 }
 if(a==="team.revoke"){
  if(!uuid(b.memberId))return respond({error:"Valid memberId required"},400);
  const {data,error}=await db.from("business_team_members").update({status:"revoked",updated_at:new Date().toISOString()}).eq("id",b.memberId).eq("business_id",business).select("id,invite_email,status").maybeSingle();
  if(error||!data)return respond({error:"Team record not found",code:error?.code},404);
  await db.from("audit_events").insert({owner_id:owner,business_id:business,actor_type:"user",event_type:"team.member.revoked",entity_type:"team_member",entity_id:data.id,summary:"Team member draft revoked"});
  return respond({data});
 }
 if(a==="integrations.list"){
  if(!access.permissions?.security&&access.role!=="owner"&&access.role!=="admin")return respond({data:[],connectorsEnabled:false,accessDenied:true,notice:"Integration settings are restricted to owners and administrators."});
  const {data,error}=await db.from("integration_connections").select("id,provider,connection_status,external_account_id,scopes,last_verified_at,last_error_code,updated_at").eq("business_id",business).order("provider");
  if(error)return respond({error:"Integration status load failed",code:error.code},400);
  return respond({data:data||[],connectorsEnabled:false,notice:"Provider OAuth and payroll sync are not configured. No credentials are stored or requested in the browser."});
 }
 if(a==="security.audit.list"){
  if(!access.permissions?.security&&access.role!=="owner"&&access.role!=="admin")return respond({data:[],accessDenied:true,appendOnly:true,rlsEnabled:true,backupStatus:"Managed by Supabase project configuration; restore drill not verified"});
  const {data,error}=await db.from("audit_events").select("id,actor_type,actor_key,event_type,entity_type,entity_id,summary,metadata,created_at").eq("business_id",business).order("created_at",{ascending:false}).limit(100);
  if(error)return respond({error:"Audit log load failed",code:error.code},400);
  return respond({data:data||[],appendOnly:true,rlsEnabled:true,backupStatus:"Managed by Supabase project configuration; restore drill not verified"});
 }
 return respond({error:"Unsupported action"},400);
});