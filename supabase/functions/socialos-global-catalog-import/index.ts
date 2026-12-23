import { createClient } from "npm:@supabase/supabase-js@2";
import { unzipSync, strFromU8 } from "npm:fflate@0.8.2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const HEADERS = { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY, "Content-Type": "application/json" };

const CATALOG = [
["business-operations","Business Operations","Business & Professional","Core business support and outsourced operating services",["Business consulting","Business process outsourcing","Virtual assistant services","Company formation support","Franchise consulting","Procurement services","Business brokerage","Market research","Business plan development","Project management office","Quality management consulting","Business continuity planning"]],
["finance-banking-payments","Banking & Payments","Finance","Banking access, payment acceptance, transfers and treasury operations",["Business banking","Personal banking","Merchant acquiring","Payment gateway services","POS and QR payment acceptance","International money transfers","Foreign exchange services","Corporate treasury services","Cash management","Escrow services","Open banking connectivity","Payment reconciliation"]],
["finance-lending-credit","Lending & Credit","Finance","Credit origination, secured lending and business finance discovery",["Personal loans","Business loans","SME working capital finance","Mortgage loans","Commercial property loans","Loan against property","Equipment finance","Vehicle finance","Invoice discounting","Trade finance","Microfinance","Credit advisory and comparison"]],
["finance-insurance","Insurance & Risk","Finance","Insurance distribution, comparison, brokerage and risk services",["Life insurance","Health insurance","Motor insurance","Home and property insurance","Commercial property insurance","Business liability insurance","Professional indemnity insurance","Cyber insurance","Travel insurance","Marine and cargo insurance","Insurance brokerage","Claims assistance"]],
["finance-accounting-tax","Accounting & Tax","Finance","Bookkeeping, tax compliance and financial reporting services",["Bookkeeping","Management accounts","Financial statement preparation","Payroll accounting","Income tax preparation","Corporate tax compliance","VAT and GST filing","Tax planning advisory","Audit and assurance","Transfer pricing advisory","Company secretarial services","Accounts payable and receivable outsourcing"]],
["finance-investment-wealth","Investment & Wealth","Finance","Investment research, portfolio administration and wealth services",["Investment advisory","Portfolio management","Mutual fund distribution","ETF and index fund services","Retirement planning","Pension administration","Private wealth management","Family office services","Equity research","Fixed income advisory","Alternative investment administration","Financial planning"]],
["finance-fintech","Fintech & Financial Infrastructure","Finance","Technology and infrastructure serving financial institutions",["KYC and identity verification","AML screening tools","Fraud detection services","Credit scoring platforms","Lending software","Core banking software","Financial data APIs","Regulatory reporting software","Collections management","Digital wallet infrastructure","Remittance technology","Embedded finance integrations"]],
["real-estate-sales-leasing","Real Estate Sales & Leasing","Real Estate","Residential, commercial, land and investment property transactions",["Residential property brokerage","Commercial property brokerage","Luxury property brokerage","Off-plan property sales","Land and plot brokerage","Industrial property brokerage","Retail and office leasing","Residential rentals","Tenant placement","Property auctions","Real estate investment sourcing","International property brokerage"]],
["real-estate-management","Property & Asset Management","Real Estate","Operations and lifecycle management for property owners and investors",["Residential property management","Commercial property management","HOA and community management","Facility management","Rent collection and tenancy administration","Short-term rental management","Vacation home management","Property portfolio management","Lease administration","Property maintenance coordination","Asset performance reporting","Tenant screening"]],
["real-estate-finance","Real Estate Finance & Investment","Real Estate","Property financing, investment structuring and transaction support",["Mortgage brokerage","Home loan comparison","Commercial mortgage advisory","Real estate private equity services","Real estate investment syndication administration","Property crowdfunding infrastructure","Real estate portfolio analytics","Property investment advisory","Refinance and equity release advisory","Construction finance advisory"]],
["real-estate-valuation-legal","Property Valuation, Legal & Due Diligence","Real Estate","Professional checks and transaction services; regulated work requires local authorization",["Property valuation and appraisal","Building survey and inspection","Title search and verification","Conveyancing and closing support","Property legal advisory","Land survey and mapping","Property tax advisory","Planning and zoning due diligence","Environmental property assessment","Building compliance inspection","Lease and contract review","Real estate transaction coordination"]],
["real-estate-construction","Construction & Development","Real Estate","Development, building, renovation and technical project delivery",["Real estate development management","General contracting","Residential construction","Commercial construction","Interior fit-out","Renovation and remodeling","Architecture and design","Structural engineering","Civil engineering","MEP engineering","Quantity surveying and cost estimation","Construction project management","Building materials supply","Prefabricated construction"]],
["real-estate-home-services","Home & Property Services","Real Estate","Essential property services for owners, tenants and property managers",["Plumbing services","Electrical services","HVAC installation and repair","Painting and decorating","Roofing and waterproofing","Carpentry and joinery","Pest control","Deep cleaning","Landscaping and gardening","Pool maintenance","Appliance repair","Smart home installation","Moving and relocation","Security systems installation"]],
["ecommerce-retail","E-commerce & Retail","Commerce","Digital and physical commerce services across product categories",["Online marketplace services","D2C store setup","Retail store operations","Wholesale distribution","Dropshipping operations","Product sourcing","Inventory management","Retail merchandising","Subscription commerce","Cross-border e-commerce","Returns and reverse logistics","Retail point-of-sale systems"]],
["marketing-media","Marketing, Advertising & Media","Marketing","Customer acquisition, brand, content and media production services",["Digital marketing agency","Search engine optimization","Paid search advertising","Social media management","Performance marketing","Influencer marketing","Email and SMS marketing","Content writing","Video production","Graphic design","Brand strategy","Public relations","Marketing analytics","Lead generation","Affiliate marketing"]],
["technology-it","Technology, Software & IT","Technology","Software development, IT operations and digital transformation services",["Custom software development","Web development","Mobile app development","AI and automation consulting","Cloud infrastructure services","Cybersecurity services","Managed IT support","Data engineering","Business intelligence and analytics","CRM implementation","ERP implementation","API integration","SaaS product development","IT hardware procurement","Software testing and QA"]],
["healthcare-wellness","Healthcare & Wellness","Healthcare","Healthcare delivery and support; clinical services require licensed professionals",["Primary care clinics","Specialist medical services","Dental services","Diagnostic laboratories","Medical imaging","Telehealth services","Home healthcare","Elder care services","Mental health counselling","Physiotherapy","Pharmacy services","Medical equipment supply","Healthcare administration outsourcing","Medical billing services"]],
["education-training","Education & Training","Education","Learning, skills development, tutoring and corporate training",["Online courses","Professional certification training","School education services","University admissions consulting","Language training","Corporate learning and development","Technical bootcamps","Private tutoring","Test preparation","Vocational training","Executive coaching","Learning management systems"]],
["travel-hospitality","Travel & Hospitality","Travel","Travel planning, accommodation, tourism and hospitality operations",["Travel agency services","Corporate travel management","Hotel booking and management","Vacation rental services","Tour operator services","Destination management","Visa assistance services","Airport transfer services","Car rental services","Travel insurance distribution","Event and conference travel","Hospitality consulting"]],
["food-restaurants","Food, Restaurants & Catering","Food","Food service, restaurant operations, catering and delivery",["Restaurant operations","Cloud kitchen services","Catering services","Food delivery platforms","Food wholesale distribution","Grocery delivery","Food manufacturing","Bakery and confectionery","Coffee shop operations","Restaurant marketing","Restaurant POS systems","Food safety consulting"]],
["logistics-transport","Logistics & Transportation","Logistics","Freight, mobility, delivery and supply chain services",["Freight forwarding","Last-mile delivery","Courier and parcel services","Warehousing","Supply chain management","Customs brokerage","Fleet management","Trucking services","Cold chain logistics","Moving services","Passenger transportation","International shipping"]],
["manufacturing-industry","Manufacturing & Industrial","Industry","Industrial production, sourcing, maintenance and engineering services",["Contract manufacturing","Industrial automation","Machine maintenance","Industrial equipment supply","Product design and prototyping","Quality inspection","Industrial safety consulting","Factory operations consulting","Packaging manufacturing","Electronics manufacturing","Industrial spare parts","Technical documentation"]],
["agriculture-food-systems","Agriculture & Food Systems","Agriculture","Farm services, agri-inputs, markets and agricultural technology",["Farm management services","Agricultural equipment rental","Seeds and fertilizer distribution","Crop advisory services","Soil testing","Irrigation installation","Drone crop monitoring","Agri commodity trading","Cold storage services","Livestock services","Food processing","Agritech software"]],
["energy-utilities","Energy & Utilities","Energy","Energy supply, efficiency, renewable and utility support",["Solar installation","Renewable energy project development","Energy audits","Battery storage systems","EV charging installation","Electrical utility services","Water treatment","Waste management","Energy trading support","Building energy management"]],
["hr-staffing","Human Resources & Staffing","People","Hiring, payroll, talent management and workforce services",["Recruitment agency","Executive search","Temporary staffing","Payroll outsourcing","Employer of record services","HR consulting","Background verification","Employee benefits administration","Learning and development","Workforce scheduling","Talent assessment"]],
["legal-compliance","Legal, Compliance & Government Support","Professional","Legal and regulatory support; services depend on local licensing rules",["Corporate legal services","Contract drafting and review","Intellectual property services","Immigration legal support","Regulatory compliance consulting","Data protection consulting","Company registration support","Dispute resolution and mediation","Notary and document services","Licensing application support"]],
["security-safety","Security & Safety","Professional","Physical, operational and digital safety services",["Security guard services","Alarm monitoring","CCTV installation","Access control systems","Fire safety inspection","Fire protection installation","Workplace safety consulting","Cyber incident response","Executive protection","Risk assessment"]],
["automotive-mobility","Automotive & Mobility","Mobility","Vehicle sales, servicing, fleet and mobility solutions",["Vehicle dealership","Used vehicle marketplace","Vehicle repair and servicing","Vehicle inspection","Vehicle leasing","Fleet leasing","Auto parts distribution","Vehicle insurance brokerage","EV charging and servicing","Roadside assistance"]],
["events-entertainment","Events, Sports & Entertainment","Lifestyle","Event production, venue, talent and recreation services",["Event planning","Wedding planning","Corporate event production","Venue booking","Ticketing services","Sports coaching","Fitness studios","Talent management","Photography and videography","Entertainment production"]],
["personal-lifestyle","Personal & Lifestyle Services","Lifestyle","Everyday consumer, household and personal support services",["Beauty and salon services","Spa and wellness services","Laundry and dry cleaning","Pet care services","Home organization","Personal shopping","Senior assistance","Childcare services","Personal fitness training","Repair and handyman services"]],
["telecom-connectivity","Telecom & Connectivity","Technology","Connectivity, communications and digital infrastructure services",["Business internet services","Telecom reseller services","Unified communications","Contact center services","VoIP and cloud telephony","IoT connectivity","Network installation","Satellite connectivity"]],
["environment-sustainability","Environment & Sustainability","Environment","Environmental compliance, resource efficiency and sustainability",["Environmental consulting","Carbon accounting","ESG reporting support","Recycling services","Environmental impact assessment","Water conservation","Sustainability strategy","Green building certification support"]]
];

function slugify(s:string){return s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
async function rest(path:string,init:RequestInit={}){const r=await fetch(SUPABASE_URL+"/rest/v1/"+path,{...init,headers:{...HEADERS,...(init.headers||{})}});if(!r.ok)throw new Error("Supabase REST "+r.status+": "+(await r.text()).slice(0,700));return r;}
async function upsert(table:string,rows:unknown[],conflict:string){for(let i=0;i<rows.length;i+=400){await rest(table+"?on_conflict="+encodeURIComponent(conflict),{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(rows.slice(i,i+400))});}}
function csvRows(txt:string){const lines=txt.replace(/^\uFEFF/,"").trim().split(/\r?\n/);return lines.map(line=>line.split("\t"));}
Deno.serve(async(req:Request)=>{
 const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response(JSON.stringify({error:"POST required"}),{status:405,headers:cors});
 if(!SERVICE_KEY)return new Response(JSON.stringify({error:"Server service key missing"}),{status:500,headers:cors});
 try{
  const authHeader=req.headers.get("Authorization");
  const anonKey=Deno.env.get("SUPABASE_ANON_KEY");
  if(!authHeader||!anonKey)return new Response(JSON.stringify({error:"Authentication required"}),{status:401,headers:cors});
  const authClient=createClient(SUPABASE_URL,anonKey,{global:{headers:{Authorization:authHeader}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:authData,error:authError}=await authClient.auth.getUser();
  if(authError||!authData.user)return new Response(JSON.stringify({error:"Invalid session"}),{status:401,headers:cors});
  const {data:isPlatformAdmin,error:adminError}=await authClient.rpc("is_socialos_platform_admin");
  if(adminError)return new Response(JSON.stringify({error:"Authorization check unavailable"}),{status:503,headers:cors});
  if(!isPlatformAdmin)return new Response(JSON.stringify({error:"Platform administrator access required"}),{status:403,headers:cors});

  const prior=await (await rest("global_catalog_import_log?dataset_key=eq.global-countries-geonames-cities-v1&select=status,countries_imported,cities_imported,services_imported")).json();
  if(prior?.[0]?.status==="complete")return new Response(JSON.stringify({status:"already_imported",...prior[0]}),{headers:cors});
  await rest("global_catalog_import_log?on_conflict=dataset_key",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({dataset_key:"global-countries-geonames-cities-v1",status:"running",started_at:new Date().toISOString(),source:"REST Countries + GeoNames cities15000"})});
  const countryRes=await fetch("https://restcountries.com/v3.1/all?fields=name,cca2,currencies,capital,region,subregion");
  if(!countryRes.ok)throw new Error("Country dataset fetch failed: "+countryRes.status);
  const rawCountries=await countryRes.json();
  const countries=rawCountries.filter((c:any)=>c.cca2&&c.name?.common).map((c:any)=>{
   const code=String(c.cca2).toUpperCase(),currency=c.currencies?Object.keys(c.currencies)[0]:"USD";
   const symbol=c.currencies?.[currency]?.symbol||currency;
   const tier=["US","GB","CA","AU","NZ","SG","AE","SA","QA","DE","FR","JP","KR","CH","IN","HK","NL","IE"].includes(code)?"tier1":"tier2";
   return {country_code:code,country_name:c.name.common,currency_code:String(currency).slice(0,3),currency_symbol:String(symbol).slice(0,12),default_area_unit:["US","LR","MM"].includes(code)?"sqft":"sqm",market_tier:tier,enabled:true};
  });
  await upsert("global_countries",countries,"country_code");
  const countrySet=new Set(countries.map((c:any)=>c.country_code));
  const adminRes=await fetch("https://download.geonames.org/export/dump/admin1CodesASCII.txt");
  if(!adminRes.ok)throw new Error("GeoNames administrative-area download failed: "+adminRes.status);
  const adminRows=csvRows(strFromU8(new Uint8Array(await adminRes.arrayBuffer())));
  const regions=adminRows.map(row=>{
   const parts=(row[0]||"").split(".");
   const country=parts[0]||"",code=parts.slice(1).join(".");
   const name=(row[1]||"").trim();
   if(parts.length<2||!countrySet.has(country)||!code||!name)return null;
   return {country_code:country,region_code:code,region_name:name,admin_level:"admin1",source:"GeoNames admin1CodesASCII",enabled:true};
  }).filter(Boolean);
  await upsert("global_regions",regions,"country_code,region_code");
  const regionNames=new Map(regions.map((r:any)=>[r.country_code+":"+r.region_code,r.region_name]));
  const zipRes=await fetch("https://download.geonames.org/export/dump/cities15000.zip");
  if(!zipRes.ok)throw new Error("GeoNames city download failed: "+zipRes.status);
  const files=unzipSync(new Uint8Array(await zipRes.arrayBuffer()));
  const entry=Object.entries(files).find(([name])=>name.toLowerCase().endsWith(".txt"))?.[1];
  if(!entry)throw new Error("GeoNames archive did not contain a TXT file");
  const rows=csvRows(strFromU8(entry));
  const cityMap=new Map<string,any>();
  for(const row of rows){
   if(row.length<19)continue;
   const geonameId=Number(row[0]),name=row[1],lat=Number(row[4]),lon=Number(row[5]),featureClass=row[6],featureCode=row[7],cc=row[8],admin1=row[10],population=Number(row[14])||0,timezone=row[17]||null;
   if(!countrySet.has(cc)||!name||!Number.isFinite(lat)||!Number.isFinite(lon))continue;
   if(population<50000&&!["PPLC","PPLA","PPLA2","PPLA3"].includes(featureCode))continue;
   const cityType=featureCode==="PPLC"?"capital":featureCode.startsWith("PPLA")?"administrative":"major";
   const city={country_code:cc,city_name:name,admin_area:regionNames.get(cc+":"+admin1)||admin1||null,featured:population>=500000||cityType==="capital",enabled:true,population,latitude:lat,longitude:lon,city_type:cityType,geoname_id:geonameId,timezone,source:"GeoNames cities15000"};
   const key=cc+":"+name.toLowerCase(),old=cityMap.get(key);
   if(!old||population>old.population)cityMap.set(key,city);
  }
  const cities=[...cityMap.values()];
  await upsert("global_cities",cities,"city_key");
  const categories=CATALOG.map((c:any,i:number)=>({slug:c[0],name:c[1],sector:c[2],description:c[3],sort_order:i+1,enabled:true}));
  const services:any[]=[];
  for(const c of CATALOG){for(const name of c[4] as string[]){services.push({slug:slugify(c[0]+"-"+name),category_slug:c[0],name,description:name+" services, discovery, provider matching and workflow support.",customer_segments:["consumer","small_business","mid_market","enterprise"],revenue_models:["subscription","lead_fee","commission","transaction_fee","service_fee"],regulated:["Finance","Real Estate","Healthcare","Professional"].includes(c[2]),enabled:true});}}
  await upsert("global_service_categories",categories,"slug");
  await upsert("global_services",services,"slug");
  await rest("global_catalog_import_log?on_conflict=dataset_key",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({dataset_key:"global-countries-geonames-cities-v1",status:"complete",countries_imported:countries.length,cities_imported:cities.length,services_imported:services.length,source:"REST Countries + GeoNames cities15000",completed_at:new Date().toISOString()})});
  return new Response(JSON.stringify({status:"complete",countries:countries.length,regions:regions.length,cities:cities.length,service_categories:categories.length,services:services.length,source:"REST Countries + GeoNames cities15000"}),{headers:cors});
 }catch(e){
  const msg=e instanceof Error?e.message:String(e);
  try{await rest("global_catalog_import_log?on_conflict=dataset_key",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({dataset_key:"global-countries-geonames-cities-v1",status:"failed",error_message:msg})});}catch{}
  return new Response(JSON.stringify({status:"failed",error:msg}),{status:500,headers:cors});
 }
});