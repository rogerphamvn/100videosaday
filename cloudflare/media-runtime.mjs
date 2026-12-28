import { validatePromptPair } from './prompt-validation.mjs';
import { runVisionQaGate } from './vision-qa-gate.mjs';
import { autoSaveCompletedJob } from './golden-prompt-api.mjs';
import { evaluateAhmcPack, AHMC_PACK_VERSION } from '../integrations/ahmc-gate.mjs';
import { auditPromptErgonomicGrip, isPackagingScene } from '../integrations/pass-e-physics.mjs';
import { buildModelPriceComparison, planContinuousVideoSegments } from '../integrations/video-segment-planner.mjs';
import { buildNaturalAssetFilename, sanitizeMediaBytes } from '../integrations/media-hygiene.mjs';
import {
  MediaProviderError, compileMediaInput, discoverMediaModels, estimateFalCost,
  extractMediaResult, pollMedia, submitMedia, validateProviderAssetUrl
} from '../integrations/media-providers.mjs';

const JSON_HEADERS={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store, max-age=0'};
const MAX_BODY=262_144, MAX_MCP_MEDIA_BODY=2_097_152, QUOTE_TTL=600, DEFAULT_PROJECT_USD_CAP=2, OWNER_PROJECT_USD_CAP=30, MAX_PROXY_BYTES=134_217_728, INLINE_CHUNK_CHARS=900_000;
const encoder=new TextEncoder();
export class MediaRuntimeError extends Error{constructor(code,message,status=400,details){super(message);this.name='MediaRuntimeError';this.code=code;this.status=status;this.details=details;}}
const json=(payload,status=200)=>new Response(JSON.stringify(payload),{status,headers:JSON_HEADERS});
const now=()=>Math.floor(Date.now()/1000);
const makeId=prefix=>`${prefix}_${crypto.randomUUID()}`;
const parse=(value,fallback=null)=>{try{return JSON.parse(value);}catch{return fallback;}};
const rows=async statement=>{const r=await statement.all();return r.results??r;};
function requiredId(value,name='id'){if(typeof value!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(value))throw new MediaRuntimeError('validation_failed',`${name} is invalid.`,400,{field:name});return value;}
function projectUsdCap(env){const configured=Number(env.WORKFLOW_MEDIA_PROJECT_USD_CAP);return Number.isFinite(configured)&&configured>0?Math.min(configured,OWNER_PROJECT_USD_CAP):DEFAULT_PROJECT_USD_CAP;}
function money(value,name,maximum){if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>maximum)throw new MediaRuntimeError('validation_failed',`${name} must be from 0 to ${maximum} USD.`,400,{field:name});return Math.round(value*1_000_000);}
async function boundedJson(request, maxBytes = MAX_BODY){if((request.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')throw new MediaRuntimeError('content_type_required','Content-Type application/json is required.',415);const declared=Number(request.headers.get('Content-Length')||0);if(declared>maxBytes)throw new MediaRuntimeError('request_too_large','Media request is too large.',413);const text=await request.text();if(encoder.encode(text).byteLength>maxBytes)throw new MediaRuntimeError('request_too_large','Media request is too large.',413);try{const data=JSON.parse(text);if(!data||typeof data!=='object'||Array.isArray(data))throw new Error();return data;}catch{throw new MediaRuntimeError('invalid_json','Request body must be a JSON object.',400);}}
function stable(value){if(Array.isArray(value))return `[${value.map(stable).join(',')}]`;if(value&&typeof value==='object')return `{${Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>`${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;return JSON.stringify(value);}
async function hash(value){const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',typeof value==='string'?encoder.encode(value):value));return [...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function project(env,projectId){if(!env.AUTH_DB)throw new MediaRuntimeError('database_not_configured','Media database is not configured.',503);const r=await env.AUTH_DB.prepare('SELECT id FROM production_projects WHERE id = ?').bind(projectId).first();if(!r)throw new MediaRuntimeError('project_not_found','Project was not found.',404);return r;}
async function credentialEnv(env,provider){if(typeof env.resolveMediaCredentials==='function'){const resolved=await env.resolveMediaCredentials(provider);if(!resolved)throw new MediaRuntimeError('media_provider_not_configured',`${provider} credential is not configured.`,503,{provider});return {...env,...resolved};}return env;}
const fetchOptions=env=>env.MEDIA_FETCH?{fetchImpl:env.MEDIA_FETCH}:{};

async function currentSources(env,projectId){const workflow=await env.AUTH_DB.prepare('SELECT source_revision FROM workflow_projects WHERE project_id = ?').bind(projectId).first();if(!workflow)throw new MediaRuntimeError('workflow_not_found','Project workflow was not found.',409);const sourceRows=await rows(env.AUTH_DB.prepare('SELECT * FROM workflow_sources WHERE project_id = ? ORDER BY source_slot, id').bind(projectId));const basis=`${projectId}|${Number(workflow.source_revision)}|${sourceRows.map(r=>`${r.kind}:${r.content_hash}`).join('|')}`;return {id:`snap_${(await hash(basis)).slice(0,32)}`,rows:sourceRows};}
async function verifiedDraft(env,projectId,draftId,mediaType){const snapshot=await currentSources(env,projectId);const row=draftId?await env.AUTH_DB.prepare("SELECT * FROM workflow_drafts WHERE id=? AND project_id=? AND draft_type IN ('prompt_pair','clone')").bind(draftId,projectId).first():await env.AUTH_DB.prepare("SELECT * FROM workflow_drafts WHERE project_id=? AND draft_type IN ('prompt_pair','clone') AND validation_status='valid' AND authoring_trust='verified_runtime' AND stale=0 ORDER BY updated_at DESC LIMIT 1").bind(projectId).first();if(!row)throw new MediaRuntimeError('verified_prompt_not_found','No verified current prompt pair is available.',409);if(row.validation_status!=='valid'||row.authoring_trust!=='verified_runtime'||Number(row.stale)!==0)throw new MediaRuntimeError('prompt_not_verified','Media execution requires a valid current prompt authored by the verified runtime.',409);const pair=parse(row.payload_json);const validation=pair?validatePromptPair(pair.megaPrompt,pair.negativePrompt):{valid:false,errors:['invalid JSON']};if(!validation.valid)throw new MediaRuntimeError('prompt_validation_failed','Canonical prompt pair failed validation.',422,{errors:validation.errors.slice(0,10)});if(pair.megaPrompt.mediaType!==mediaType||pair.negativePrompt.mediaType!==mediaType)throw new MediaRuntimeError('prompt_media_type_mismatch','Prompt media type does not match the selected node.',409);if(row.source_snapshot_id!==snapshot.id||pair.megaPrompt.provenance.projectId!==projectId||pair.megaPrompt.provenance.sourceSnapshotId!==snapshot.id||pair.negativePrompt.provenance.projectId!==projectId||pair.negativePrompt.provenance.sourceSnapshotId!==snapshot.id)throw new MediaRuntimeError('prompt_context_mismatch','Prompt provenance does not match current product sources.',409);const expected=new Map(snapshot.rows.map(r=>[`${r.kind}|${r.content_hash}`,r]));const evidence=new Map();for(const e of pair.megaPrompt.sourceEvidence||[]){const kind=e.kind==='product_photo'?'product':e.kind==='packaging_photo'?'packaging':null;if(kind&&e.productEvidence===true&&e.hashStatus==='verified_bytes')evidence.set(`${kind}|${e.contentHash}`,e);}if(expected.size!==evidence.size||[...expected.keys()].some(k=>!evidence.has(k)))throw new MediaRuntimeError('prompt_source_evidence_mismatch','Prompt evidence does not exactly match current source bytes.',409);for(const [key,source] of expected){const e=evidence.get(key),role=source.kind==='product'?'product_identity':'packaging_identity';if(!(pair.megaPrompt.productLock.references||[]).some(ref=>ref.evidenceRef===e.evidenceId&&ref.role===role&&ref.fidelity==='exact'))throw new MediaRuntimeError('prompt_identity_lock_incomplete','Prompt lacks an exact identity lock for every source.',409);}return {row,pair,sources:snapshot.rows,snapshotId:snapshot.id};}

function normalizeParameters(mediaType,input={}){const out={};const ratio=input.aspectRatio??input.ratio;if(ratio!==undefined){if(!['auto','1:1','4:5','9:16','16:9','4:3','3:4','3:2','2:3','21:9'].includes(ratio))throw new MediaRuntimeError('validation_failed','ratio is invalid.',400);out.aspectRatio=ratio;}if(mediaType==='video'){const duration=Number(input.duration??input.segmentSeconds??15),totalDuration=Number(input.totalDuration??duration);if(!Number.isInteger(duration)||duration<3||duration>30)throw new MediaRuntimeError('validation_failed','segmentSeconds must be an integer from 3 to 30.',400);if(![15,30,45,60].includes(totalDuration)||totalDuration<duration)throw new MediaRuntimeError('validation_failed','totalDuration must be 15, 30, 45, or 60 seconds and no shorter than one segment.',400);out.duration=duration;out.totalDuration=totalDuration;if(input.resolution!==undefined){if(!['360p','480p','480P','720p','720P','768p','768P','1080p','1080P','1K','2K','2k','4K','4k'].includes(input.resolution))throw new MediaRuntimeError('validation_failed','resolution is invalid.',400);out.resolution=input.resolution;}out.generateAudio=input.generateAudio===true;if(input.promptMode!==undefined){if(!['standard','raw_multishot_drama'].includes(input.promptMode))throw new MediaRuntimeError('validation_failed','promptMode is invalid.',400);out.promptMode=input.promptMode;}}else{if(input.quality!==undefined){if(!['low','medium','high','xhigh','max','auto'].includes(input.quality))throw new MediaRuntimeError('validation_failed','quality is invalid.',400);out.quality=input.quality;}if(input.outputFormat!==undefined){if(!['png','jpeg','webp'].includes(input.outputFormat))throw new MediaRuntimeError('validation_failed','outputFormat is invalid.',400);out.outputFormat=input.outputFormat;}if(input.resolution!==undefined){if(!['1k','2k','4k','1K','2K','4K'].includes(input.resolution))throw new MediaRuntimeError('validation_failed','resolution is invalid.',400);out.resolution=input.resolution;}if(input.promptMode!==undefined){if(!['standard','raw_drama_image'].includes(input.promptMode))throw new MediaRuntimeError('validation_failed','promptMode is invalid.',400);out.promptMode=input.promptMode;}if(input.version!==undefined){if(!['flare','sunburst'].includes(input.version))throw new MediaRuntimeError('validation_failed','version is invalid.',400);out.version=input.version;}}return out;}
function settingDto(r){return {projectId:r.project_id,nodeId:r.node_id,provider:r.provider,mediaType:r.media_type,modelId:r.model_id,parameters:parse(r.parameters_json,{}),revision:Number(r.revision),updatedAt:Number(r.updated_at)};}
function budgetDto(row,usage={}){return {projectId:row.project_id,totalUsd:Number(row.limit_microusd)/1e6,maxPerJobUsd:Number(row.max_job_microusd)/1e6,state:row.state,revision:Number(row.revision),usedUsd:Number(usage.used||0)/1e6,reservedUsd:Number(usage.reserved||0)/1e6,remainingUsd:Math.max(0,Number(row.limit_microusd)-Number(usage.used||0)-Number(usage.reserved||0))/1e6,hardProviderCap:false};}
async function ensureBudget(env,projectId){const t=now();await env.AUTH_DB.prepare("INSERT OR IGNORE INTO media_budget_envelopes(project_id,limit_microusd,max_job_microusd,state,revision,created_at,updated_at) VALUES(?,0,0,'paused',1,?,?)").bind(projectId,t,t).run();return env.AUTH_DB.prepare('SELECT * FROM media_budget_envelopes WHERE project_id=?').bind(projectId).first();}
async function budgetSnapshot(env,projectId){const row=await ensureBudget(env,projectId);const usage=await env.AUTH_DB.prepare("SELECT COALESCE(SUM(CASE WHEN status='complete' THEN COALESCE(actual_microusd,reserved_microusd) ELSE 0 END),0) used, COALESCE(SUM(CASE WHEN status IN ('reserved','submitted','processing','held') THEN MAX(reserved_microusd,COALESCE(actual_microusd,0)) ELSE 0 END),0) reserved FROM media_runtime_jobs WHERE project_id=?").bind(projectId).first();return budgetDto(row,usage);}
function resultDto(row){const result=parse(row.result_json,{})||{};const pstate=parse(row.provider_state_json,null);const count=(result.inline?.length||0)+(result.urls?.length||0)+(result.openrouterContent?1:0);const naturalFilenames=Array.from({length:count},(_,index)=>{const mime=result.inline?.[index]?.mediaType||(row.media_type==='video'?'video/mp4':'image/png');return buildNaturalAssetFilename({mediaType:row.media_type,mimeType:mime,createdAt:Number(row.updated_at||row.created_at||0),seed:row.id,index});});return {id:row.id,projectId:row.project_id,nodeId:row.node_id,draftId:row.draft_id,provider:row.provider,mediaType:row.media_type,modelId:row.model_id,status:row.status,reservedUsd:Number(row.reserved_microusd)/1e6,actualUsd:row.actual_microusd==null?null:Number(row.actual_microusd)/1e6,providerJobId:row.provider_job_id||null,holdReason:row.hold_reason||null,providerError:pstate?.providerError||null,assets:Array.from({length:count},(_,index)=>`/api/media/assets/${encodeURIComponent(row.id)}/${index}`),naturalFilenames,createdAt:Number(row.created_at),updatedAt:Number(row.updated_at)};}
async function getSetting(env,projectId,nodeId){const row=await env.AUTH_DB.prepare('SELECT * FROM media_node_settings WHERE project_id=? AND node_id=?').bind(projectId,nodeId).first();if(!row)throw new MediaRuntimeError('media_node_not_configured','Select a provider and model for this node first.',409);return row;}
function assertIdempotencyMatch(row,nodeId,quoteId){if(row.node_id!==nodeId||row.quote_id!==quoteId)throw new MediaRuntimeError('media_idempotency_conflict','This idempotency key already belongs to a different node or quote.',409,{jobId:row.id});}

async function catalog(request,env,url){const provider=url.searchParams.get('provider'),mediaType=url.searchParams.get('mediaType');if(!mediaCredentialProviders().includes(provider)||!['image','video'].includes(mediaType))throw new MediaRuntimeError('validation_failed','provider and mediaType are required.',400);let pEnv=env;try{pEnv=await credentialEnv(env,provider);}catch{}const data=await discoverMediaModels(provider,mediaType,pEnv,{...fetchOptions(env),allowFallback:true});return json({...data,runtimePolicy:{productReferenceRequired:true,onlyAdapterImplementedCanRun:true}});}
async function getSettings(env,url){const projectId=requiredId(url.searchParams.get('projectId'),'projectId');await project(env,projectId);return json({settings:(await rows(env.AUTH_DB.prepare('SELECT * FROM media_node_settings WHERE project_id=? ORDER BY node_id').bind(projectId))).map(settingDto)});}
async function saveSetting(input,env){const projectId=requiredId(input.projectId,'projectId'),nodeId=requiredId(input.nodeId,'nodeId');await project(env,projectId);const provider=String(input.provider||''),mediaType=String(input.mediaType||''),modelId=String(input.modelId||'');if(!mediaCredentialProviders().includes(provider)||!['image','video'].includes(mediaType)||!/^[a-zA-Z0-9._/-]{3,200}$/u.test(modelId))throw new MediaRuntimeError('validation_failed','Provider, media type, or model is invalid.',400);const pEnv=await credentialEnv(env,provider);const found=(await discoverMediaModels(provider,mediaType,pEnv,{...fetchOptions(env),allowFallback:true})).models.find(m=>m.modelId===modelId);if(!found)throw new MediaRuntimeError('media_model_unavailable','Model is not present in the provider catalog.',409);if(!found.adapterImplemented)throw new MediaRuntimeError('media_model_adapter_unavailable','Model is visible in the catalog but its product-reference adapter is not implemented.',409,{blockedReason:found.blockedReason});const parameters=normalizeParameters(mediaType,input.parameters);const t=now();await env.AUTH_DB.prepare(`INSERT INTO media_node_settings(project_id,node_id,provider,media_type,model_id,parameters_json,revision,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?) ON CONFLICT(project_id,node_id) DO UPDATE SET provider=excluded.provider,media_type=excluded.media_type,model_id=excluded.model_id,parameters_json=excluded.parameters_json,revision=media_node_settings.revision+1,updated_at=excluded.updated_at`).bind(projectId,nodeId,provider,mediaType,modelId,JSON.stringify(parameters),t,t).run();return json({setting:settingDto(await getSetting(env,projectId,nodeId)),catalogSource:found.source},200);}
async function getBudget(env,url){const projectId=requiredId(url.searchParams.get('projectId'),'projectId');await project(env,projectId);return json({budget:await budgetSnapshot(env,projectId)});}
async function saveBudget(input,env){const projectId=requiredId(input.projectId,'projectId');await project(env,projectId);const cap=projectUsdCap(env),total=money(input.totalUsd,'totalUsd',cap),max=money(input.maxPerJobUsd,'maxPerJobUsd',cap);if((total===0)!==(max===0)||max>total)throw new MediaRuntimeError('validation_failed','Set both limits to zero to pause, or maxPerJobUsd no higher than totalUsd.',400);const unresolved=await env.AUTH_DB.prepare("SELECT COUNT(*) count FROM media_runtime_jobs WHERE project_id=? AND status='held'").bind(projectId).first();if(Number(unresolved?.count||0)>0)throw new MediaRuntimeError('media_budget_hold_unresolved','Resolve held media jobs before changing or reactivating this budget.',409,{heldJobs:Number(unresolved.count)});const current=await budgetSnapshot(env,projectId),committed=Math.round((current.usedUsd+current.reservedUsd)*1e6);if(total<committed)throw new MediaRuntimeError('media_budget_below_committed','Budget cannot be lowered below spent and held/reserved amounts.',409,{committedUsd:committed/1e6});const t=now();await env.AUTH_DB.prepare("UPDATE media_budget_envelopes SET limit_microusd=?,max_job_microusd=?,state=?,revision=revision+1,updated_at=? WHERE project_id=?").bind(total,max,total>0?'active':'paused',t,projectId).run();return json({budget:await budgetSnapshot(env,projectId)});}

async function assertAhmcPackNotFailed(env,projectId){if(!env.AUTH_DB)return;const row=await env.AUTH_DB.prepare('SELECT id,gate_pass,gate_json FROM ahmc_concept_packs WHERE project_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1').bind(projectId).first().catch(()=>null);if(row&&Number(row.gate_pass)!==1)throw new MediaRuntimeError('ahmc_gate_failed','The latest ad-hook-meat-cta-engine concept pack failed the skill gate. Fix and pass the AHMC gate before quoting or running media.',409,{packId:row.id,gate:parse(row.gate_json,{})});}
async function createQuote(input,env){const projectId=requiredId(input.projectId,'projectId'),nodeId=requiredId(input.nodeId,'nodeId');await project(env,projectId);await assertAhmcPackNotFailed(env,projectId);const setting=await getSetting(env,projectId,nodeId),budget=await ensureBudget(env,projectId);if(budget.state!=='active'||Number(budget.max_job_microusd)<=0)throw new MediaRuntimeError('media_budget_not_active','Set a non-zero media budget before requesting a quote.',409);const draft=await verifiedDraft(env,projectId,input.draftId?requiredId(input.draftId,'draftId'):null,setting.media_type);const selection={provider:setting.provider,mediaType:setting.media_type,modelId:setting.model_id,parameters:parse(setting.parameters_json,{})};const providerEnv=await credentialEnv(env,selection.provider);const compiled=compileMediaInput(draft.pair,selection,draft.sources);const fingerprint=await hash(stable({draftId:draft.row.id,draftRevision:Number(draft.row.revision),selectionRevision:Number(setting.revision),provider:selection.provider,modelId:selection.modelId,compiled}));const cached=await env.AUTH_DB.prepare("SELECT * FROM media_runtime_jobs WHERE project_id=? AND request_fingerprint=? AND status='complete' ORDER BY created_at DESC LIMIT 1").bind(projectId,fingerprint).first();if(cached)return json({cacheHit:true,job:resultDto(cached)});let estimated=null,source='project_job_ceiling',estimateWarning=null,reserve=Number(budget.max_job_microusd);if(selection.provider==='fal'){try{const q=await estimateFalCost(selection.modelId,providerEnv,fetchOptions(env));estimated=Math.round(q.estimatedUsd*1e6);reserve=Math.max(1000,Math.ceil(estimated*1.25));source=q.source;}catch(error){if(!(error instanceof MediaProviderError))throw error;estimateWarning='provider_estimate_unavailable';}}if(reserve>Number(budget.max_job_microusd))throw new MediaRuntimeError('media_quote_over_job_limit','Estimated reserve exceeds maxPerJobUsd.',409,{estimatedUsd:estimated/1e6,reserveUsd:reserve/1e6,maxPerJobUsd:Number(budget.max_job_microusd)/1e6});const quoteId=makeId('mq'),t=now();await env.AUTH_DB.prepare("INSERT INTO media_quotes(id,project_id,node_id,draft_id,selection_revision,provider,media_type,model_id,input_hash,request_json,estimated_microusd,reserved_microusd,estimate_source,hard_provider_cap,status,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,0,'open',?,?)").bind(quoteId,projectId,nodeId,draft.row.id,Number(setting.revision),selection.provider,selection.mediaType,selection.modelId,fingerprint,JSON.stringify({sourceSnapshotId:draft.snapshotId,promptId:draft.pair.megaPrompt.promptId,productReferenceCount:draft.sources.length}),estimated,reserve,source,t+QUOTE_TTL,t).run();return json({cacheHit:false,quote:{id:quoteId,projectId,nodeId,draftId:draft.row.id,provider:selection.provider,mediaType:selection.mediaType,modelId:selection.modelId,estimatedUsd:estimated==null?null:estimated/1e6,reserveUsd:reserve/1e6,estimateSource:source,estimateWarning,hardProviderCap:false,expiresAt:t+QUOTE_TTL,confirmationId:quoteId,warning:'App reserve only; provider charges are not hard-capped by this quote.'}},201);}
async function loadJob(env,id){const row=await env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE id=?').bind(id).first();if(!row)throw new MediaRuntimeError('media_job_not_found','Media job was not found.',404);return row;}
function bytesToB64(bytes){let bin='';const step=0x8000;for(let i=0;i<bytes.length;i+=step)bin+=String.fromCharCode(...bytes.subarray(i,i+step));return btoa(bin);}
async function persistInlineChunks(env,row,result){const statements=[];for(let assetIndex=0;assetIndex<(result.inline||[]).length;assetIndex++){const item=result.inline[assetIndex];let cleanBase64=item.base64;try{const rawBytes=b64Bytes(item.base64);const cleaned=sanitizeMediaBytes(rawBytes,item.mediaType);if(cleaned.stripped)cleanBase64=bytesToB64(cleaned.bytes);}catch{}const chunks=[];for(let offset=0;offset<cleanBase64.length;offset+=INLINE_CHUNK_CHARS)chunks.push(cleanBase64.slice(offset,offset+INLINE_CHUNK_CHARS));for(let chunkIndex=0;chunkIndex<chunks.length;chunkIndex++)statements.push(env.AUTH_DB.prepare('INSERT INTO media_result_chunks(job_id,asset_index,chunk_index,base64_chunk) VALUES(?,?,?,?)').bind(row.id,assetIndex,chunkIndex,chunks[chunkIndex]));result.inline[assetIndex]={mediaType:item.mediaType,chunked:true,chunkCount:chunks.length,base64Chars:cleanBase64.length};}if(statements.length){if(typeof env.AUTH_DB.batch!=='function')throw new MediaRuntimeError('media_chunk_storage_unavailable','Atomic chunk storage is unavailable.',503);await env.AUTH_DB.batch(statements);}return result;}
async function finishResult(env,row,payload){
  let result;
  try{result=extractMediaResult(row.provider,row.media_type,payload);for(const url of result.urls)validateProviderAssetUrl(row.provider,url);result=await persistInlineChunks(env,row,result);}
  catch(error){await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status='held',hold_reason=?,updated_at=? WHERE id=?").bind(error.code||'result_validation_failed',now(),row.id).run();throw error;}
  if(row.provider==='openrouter'&&row.media_type==='video')result.openrouterContent=true;
  const actual=result.actualUsd==null?null:Math.round(result.actualUsd*1e6),t=now();
  let holdReason=null;
  if(row.provider==='openrouter'&&actual==null)holdReason='openrouter_cost_unverified';
  if(row.provider==='openrouter'&&String(env.WORKFLOW_PILOT_BILLING_MODE||'').trim()==='openrouter_credits'){
    if(payload?.usage?.is_byok===true)holdReason='openrouter_byok_disallowed';
    else if(payload?.usage?.is_byok!==false)holdReason='openrouter_billing_mode_unverified';
  }
  if(actual!=null&&actual>Number(row.reserved_microusd))holdReason='media_actual_cost_exceeded_reserve';
  await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status=?,actual_microusd=?,result_json=?,provider_state_json=NULL,hold_reason=?,updated_at=? WHERE id=?").bind(holdReason?'held':'complete',actual,JSON.stringify(result),holdReason,t,row.id).run();
  return loadJob(env,row.id);
}
async function submitJob(input,env){const projectId=requiredId(input.projectId,'projectId'),nodeId=requiredId(input.nodeId,'nodeId'),quoteId=requiredId(input.quoteId,'quoteId'),confirmationId=requiredId(input.confirmationId,'confirmationId'),idem=requiredId(input.idempotencyKey,'idempotencyKey');if(confirmationId!==quoteId)throw new MediaRuntimeError('media_confirmation_invalid','confirmationId must exactly match the displayed quote ID.',409);if(String(env.WORKFLOW_MEDIA_EXECUTION_ENABLED||'').trim().toLowerCase()!=='true')throw new MediaRuntimeError('media_execution_disabled','Media execution is disabled. The quote is preserved and no provider request was sent.',409);await project(env,projectId);const existing=await env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE project_id=? AND idempotency_key=?').bind(projectId,idem).first();if(existing){assertIdempotencyMatch(existing,nodeId,quoteId);if(existing.status==='reserved'){await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status='held',hold_reason='media_submit_outcome_unknown',updated_at=? WHERE id=? AND status='reserved'").bind(now(),existing.id).run();throw new MediaRuntimeError('media_submit_outcome_unknown','A previous submit stopped after the durable intent was stored. Budget is held and the paid request will never be replayed automatically.',409,{jobId:existing.id});}return json({idempotent:true,job:resultDto(existing)});}const q=await env.AUTH_DB.prepare("SELECT * FROM media_quotes WHERE id=? AND project_id=? AND node_id=? AND status='open'").bind(quoteId,projectId,nodeId).first();if(!q||Number(q.expires_at)<now())throw new MediaRuntimeError('media_quote_invalid','Quote is missing, consumed, or expired.',409);const setting=await getSetting(env,projectId,nodeId);if(Number(setting.revision)!==Number(q.selection_revision)||setting.model_id!==q.model_id)throw new MediaRuntimeError('media_quote_stale','Node selection changed after this quote.',409);const draft=await verifiedDraft(env,projectId,q.draft_id,q.media_type);const selection={provider:q.provider,mediaType:q.media_type,modelId:q.model_id,parameters:parse(setting.parameters_json,{})};const compiled=compileMediaInput(draft.pair,selection,draft.sources);if(await hash(stable({draftId:draft.row.id,draftRevision:Number(draft.row.revision),selectionRevision:Number(setting.revision),provider:selection.provider,modelId:selection.modelId,compiled}))!==q.input_hash)throw new MediaRuntimeError('media_quote_stale','Prompt or source inputs changed after this quote.',409);const jobId=makeId('mjob'),t=now();try{await env.AUTH_DB.prepare("INSERT INTO media_runtime_jobs(id,project_id,node_id,quote_id,draft_id,provider,media_type,model_id,request_fingerprint,idempotency_key,status,reserved_microusd,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'reserved',?,?,?)").bind(jobId,projectId,nodeId,quoteId,q.draft_id,q.provider,q.media_type,q.model_id,q.input_hash,idem,Number(q.reserved_microusd),t,t).run();await env.AUTH_DB.prepare("UPDATE media_quotes SET status='consumed' WHERE id=? AND status='open'").bind(quoteId).run();}catch(error){const raced=await env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE project_id=? AND idempotency_key=?').bind(projectId,idem).first();if(raced){assertIdempotencyMatch(raced,nodeId,quoteId);if(raced.status==='reserved'){await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status='held',hold_reason='media_submit_outcome_unknown',updated_at=? WHERE id=? AND status='reserved'").bind(now(),raced.id).run();throw new MediaRuntimeError('media_submit_outcome_unknown','A concurrent submit has an uncertain outcome. Budget is held and the request will not be replayed.',409,{jobId:raced.id});}return json({idempotent:true,job:resultDto(raced)});}const msg=String(error?.message||'');if(msg.includes('media_budget_'))throw new MediaRuntimeError(msg.match(/media_[a-z_]+/)?.[0]||'media_budget_rejected','Budget reservation failed.',409);throw error;}if(input.autopilotRunId!==undefined){const autopilotRunId=requiredId(input.autopilotRunId,'autopilotRunId'),autopilot=await env.AUTH_DB.prepare('SELECT project_id,cancel_requested,status FROM autopilot_runs WHERE id=?').bind(autopilotRunId).first();if(!autopilot||autopilot.project_id!==projectId)throw new MediaRuntimeError('autopilot_run_invalid','Autopilot run does not match this media request.',409);if(Number(autopilot.cancel_requested)!==0||!['queued','running'].includes(autopilot.status)){await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status='failed',hold_reason='autopilot_cancelled_before_submit',updated_at=? WHERE id=? AND status='reserved'").bind(now(),jobId).run();throw new MediaRuntimeError('autopilot_cancelled_before_submit','Autopilot was cancelled before the provider request.',409,{jobId});}}let submitted;try{submitted=await submitMedia(q.provider,q.media_type,q.model_id,compiled,await credentialEnv(env,q.provider),fetchOptions(env));}catch(error){const providerStatus=error?.details?.providerStatus,definite=Number.isInteger(providerStatus)&&providerStatus>=400&&providerStatus<500&&providerStatus!==408;await env.AUTH_DB.prepare(`UPDATE media_runtime_jobs SET status=?,hold_reason=?,updated_at=? WHERE id=?`).bind(definite?'failed':'held',error.code||'media_submit_unknown',now(),jobId).run();throw new MediaRuntimeError(definite?'media_submit_rejected':'media_submit_outcome_unknown',definite?'Provider rejected the request; no automatic retry was made.':'Submit outcome is unknown. Budget is held and the paid request will never be replayed automatically.',definite?error.status:409,{jobId});}await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status=?,provider_job_id=?,provider_state_json=?,updated_at=? WHERE id=?").bind(submitted.synchronous?'processing':'submitted',submitted.providerJobId,JSON.stringify({accepted:true,pollFailures:0}),now(),jobId).run();let row=await loadJob(env,jobId);if(submitted.synchronous)row=await finishResult(env,row,submitted.payload);return json({idempotent:false,job:resultDto(row)},201);}
async function pollJob(env,id){let row=await loadJob(env,id);const pStateOld=parse(row.provider_state_json,{})||{};const needsFailDiag=row.status==='held'&&row.hold_reason==='media_provider_terminal_failure'&&row.provider_job_id&&!pStateOld.providerError;if(['complete','failed'].includes(row.status)||(row.status==='held'&&!needsFailDiag))return json({job:resultDto(row)});if(!row.provider_job_id){await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status='held',hold_reason='media_provider_job_missing',updated_at=? WHERE id=?").bind(now(),id).run();throw new MediaRuntimeError('media_provider_job_missing','The provider job ID is missing. Submit will not be replayed.',409,{jobId:id});}let polled;try{polled=await pollMedia(row.provider,row.media_type,row.model_id,row.provider_job_id,await credentialEnv(env,row.provider),fetchOptions(env));}catch(error){const previous=parse(row.provider_state_json,{})||{},state={...previous,lastPollError:error.code||'media_poll_unknown',lastPollErrorAt:now(),pollFailures:Number(previous.pollFailures||0)+1};await env.AUTH_DB.prepare('UPDATE media_runtime_jobs SET provider_state_json=?,updated_at=? WHERE id=?').bind(JSON.stringify(state),now(),id).run();throw new MediaRuntimeError('media_poll_retryable','Provider status could not be read. Retry polling this existing job; the paid submit will not be replayed.',502,{jobId:id,providerJobId:row.provider_job_id});}if(polled.status==='complete')row=await finishResult(env,row,polled.payload);else if(polled.status==='failed'){const raw=polled.payload?.usage?.cost??polled.payload?.metrics?.cost,kieCr=row.provider==='kie'&&typeof polled.payload?.data?.creditsConsumed==='number'?polled.payload.data.creditsConsumed:null,actual=typeof raw==='number'&&Number.isFinite(raw)&&raw>=0?Math.round(raw*1e6):(typeof kieCr==='number'&&Number.isFinite(kieCr)&&kieCr>=0?Math.round(kieCr*5000):null);const rawErr=polled.payload?.data?.failMsg??polled.payload?.data?.error?.message??polled.payload?.data?.error??polled.payload?.error?.message??polled.payload?.error??polled.payload?.data?.fail_reason??polled.payload?.data?.message??polled.payload?.message??null;const failCode=polled.payload?.data?.failCode??null;const errText=rawErr==null?null:(typeof rawErr==='string'?rawErr:JSON.stringify(rawErr));const providerError=[failCode?`[${failCode}]`:'',errText||''].filter(Boolean).join(' ').replace(/sk-[A-Za-z0-9_-]+/g,'[redacted]').slice(0,400)||null;const definiteZeroCharge=row.provider==='kie'&&actual===0&&Number(failCode)>=400&&Number(failCode)<500;const failState=JSON.stringify({terminalStatus:polled.payload?.data?.state||polled.payload?.data?.status||polled.payload?.status||'failed',...(providerError?{providerError}:{})});if(definiteZeroCharge){await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status='failed',actual_microusd=?,provider_state_json=?,hold_reason='media_provider_terminal_failure',updated_at=? WHERE id=?").bind(actual,failState,now(),id).run();}else{await env.AUTH_DB.prepare("UPDATE media_runtime_jobs SET status='held',actual_microusd=?,provider_state_json=?,hold_reason='media_provider_terminal_failure',updated_at=? WHERE id=?").bind(actual,failState,now(),id).run();}row=await loadJob(env,id);}else{await env.AUTH_DB.prepare('UPDATE media_runtime_jobs SET status=?,provider_state_json=?,updated_at=? WHERE id=?').bind(polled.status,JSON.stringify({accepted:true,pollFailures:0}),now(),id).run();row=await loadJob(env,id);}return json({job:resultDto(row)});}
async function listJobs(env,url){const projectId=requiredId(url.searchParams.get('projectId'),'projectId');await project(env,projectId);return json({jobs:(await rows(env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE project_id=? ORDER BY created_at DESC LIMIT 100').bind(projectId))).map(resultDto)});}
async function resolveHeldJob(env,id,input={},actor='operator'){
  const jobId=requiredId(id,'jobId');
  const row=await loadJob(env,jobId);
  if(row.status!=='held')throw new MediaRuntimeError('media_job_not_held','Only held media jobs can be reconciled.',409,{jobId,status:row.status});
  const outcome=String(input.outcome||'').trim().toLowerCase();
  if(!['failed','complete'].includes(outcome))throw new MediaRuntimeError('validation_failed','outcome must be failed or complete.',400,{field:'outcome'});
  const reason=String(input.reason||'').trim();
  if(reason.length<8||reason.length>300)throw new MediaRuntimeError('validation_failed','reason must be between 8 and 300 characters.',400,{field:'reason'});
  const cap=projectUsdCap(env);
  const reconciledActual=input.actualUsd===undefined||input.actualUsd===null?row.actual_microusd:money(input.actualUsd,'actualUsd',cap);
  const result=parse(row.result_json,{})||{};
  const assetCount=(result.inline?.length||0)+(result.urls?.length||0)+(result.openrouterContent?1:0);
  if(outcome==='complete'){
    if(assetCount<1)throw new MediaRuntimeError('media_reconcile_asset_missing','Cannot resolve a held job as complete without stored deliverable assets.',409,{jobId});
    if(reconciledActual!=null&&reconciledActual>Number(row.reserved_microusd))throw new MediaRuntimeError('media_reconcile_over_reserve','Reconciled complete cost exceeds reserved amount.',409,{jobId,reservedUsd:Number(row.reserved_microusd)/1e6,actualUsd:reconciledActual/1e6});
  }
  const t=now();
  const prevState=parse(row.provider_state_json,{})||{};
  const nextState={
    ...prevState,
    reconciliation:{
      outcome,
      reason,
      actor:String(actor||'operator').slice(0,64),
      reconciledAt:t,
      previousHoldReason:row.hold_reason||null,
      actualUsd:reconciledActual==null?null:reconciledActual/1e6
    }
  };
  const nextHoldReason=outcome==='complete'?null:(row.hold_reason||'reconciled_failed');
  await env.AUTH_DB.prepare('UPDATE media_runtime_jobs SET status=?,actual_microusd=?,hold_reason=?,provider_state_json=?,updated_at=? WHERE id=? AND status=\'held\'')
    .bind(outcome,reconciledActual,nextHoldReason,JSON.stringify(nextState),t,jobId).run();
  const unresolvedRow=await env.AUTH_DB.prepare("SELECT COUNT(*) count FROM media_runtime_jobs WHERE project_id=? AND status='held'").bind(row.project_id).first();
  const remainingHeld=Number(unresolvedRow?.count||0);
  let budgetReactivated=false;
  if(input.reactivateBudget===true&&remainingHeld===0&&(reconciledActual==null||reconciledActual<=Number(row.reserved_microusd))){
    const budgetRow=await ensureBudget(env,row.project_id);
    const current=await budgetSnapshot(env,row.project_id);
    const committed=Math.round((current.usedUsd+current.reservedUsd)*1e6);
    if(budgetRow.state==='held'&&Number(budgetRow.limit_microusd)>0&&Number(budgetRow.max_job_microusd)>0&&committed<=Number(budgetRow.limit_microusd)){
      await env.AUTH_DB.prepare("UPDATE media_budget_envelopes SET state='active',revision=revision+1,updated_at=? WHERE project_id=? AND state='held'").bind(t,row.project_id).run();
      budgetReactivated=true;
    }
  }
  return json({
    ok:true,
    job:resultDto(await loadJob(env,jobId)),
    remainingHeldJobs:remainingHeld,
    budgetReactivated,
    budget:await budgetSnapshot(env,row.project_id)
  });
}

function b64Bytes(value){const binary=atob(value),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes;}
function parseRangeSpec(rangeHeader, totalLength) {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
  const spec = rangeHeader.slice(6).split(',')[0].trim();
  const m = /^(\d*)-(\d*)$/u.exec(spec);
  if (!m) return { invalid: true };
  let start = m[1] ? Number(m[1]) : null;
  let end = m[2] ? Number(m[2]) : null;
  if (start === null && end === null) return { invalid: true };
  if (start === null) {
    start = Math.max(0, totalLength - Math.min(totalLength, end));
    end = totalLength - 1;
  } else if (end === null || end >= totalLength) {
    end = totalLength - 1;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > end || start >= totalLength) return { invalid: true };
  return { start, end };
}
async function assetResponse(env,row,index,request=null){
  if(row.status!=='complete')throw new MediaRuntimeError('media_asset_not_ready','Media asset is not ready.',409);
  const result=parse(row.result_json,{})||{};
  if(result.inline?.[index]){
    const item=result.inline[index];let base64=item.base64;
    if(item.chunked){
      const chunkRows=await rows(env.AUTH_DB.prepare('SELECT chunk_index,base64_chunk FROM media_result_chunks WHERE job_id=? AND asset_index=? ORDER BY chunk_index').bind(row.id,index));
      if(chunkRows.length!==Number(item.chunkCount)||chunkRows.some((chunk,position)=>Number(chunk.chunk_index)!==position))throw new MediaRuntimeError('media_asset_chunks_incomplete','Stored media chunks are incomplete.',503);
      base64=chunkRows.map(chunk=>chunk.base64_chunk).join('');
      if(base64.length!==Number(item.base64Chars))throw new MediaRuntimeError('media_asset_chunks_invalid','Stored media chunks failed integrity validation.',503);
    }
    const rawBytes=b64Bytes(base64);
    const cleaned=sanitizeMediaBytes(rawBytes,item.mediaType);
    const bytes=cleaned.bytes;
    const total=bytes.byteLength;
    const reqUrl=request?new URL(request.url):null;
    const isDownload=reqUrl?.searchParams?.get('download')==='1';
    const naturalName=buildNaturalAssetFilename({mediaType:row.media_type,mimeType:item.mediaType,createdAt:Number(row.updated_at||row.created_at||0),seed:row.id,index});
    const baseH={'Content-Type':item.mediaType,'Content-Disposition':`${isDownload?'attachment':'inline'}; filename="${naturalName}"`,'X-CHL-Media-Hygiene':'stripped-natural','Accept-Ranges':'bytes','Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'};
    const range=parseRangeSpec(request?.headers?.get('Range'), total);
    if(range?.invalid)return new Response(null,{status:416,headers:{...baseH,'Content-Range':`bytes */${total}`}});
    if(range){
      const slice=bytes.subarray(range.start, range.end+1);
      return new Response(request?.method==='HEAD'?null:slice,{status:206,headers:{...baseH,'Content-Range':`bytes ${range.start}-${range.end}/${total}`,'Content-Length':String(slice.byteLength)}});
    }
    return new Response(request?.method==='HEAD'?null:bytes,{headers:{...baseH,'Content-Length':String(total)}});
  }
  const hygieneMeta={mediaType:row.media_type,createdAt:Number(row.updated_at||row.created_at||0),seed:row.id,index};
  if(row.provider==='openrouter'&&row.media_type==='video'&&index===0){
    const pEnv=await credentialEnv(env,'openrouter');
    return proxyFetch(`https://openrouter.ai/api/v1/videos/${encodeURIComponent(row.provider_job_id)}/content?index=0`,{Authorization:`Bearer ${pEnv.OPENROUTER_API_KEY}`},null,env,request,hygieneMeta);
  }
  const candidate=result.urls?.[index];
  if(!candidate)throw new MediaRuntimeError('media_asset_not_found','Media asset was not found.',404);
  const checked=validateProviderAssetUrl(row.provider,candidate);
  return proxyFetch(checked.toString(),{},row.provider,env,request,hygieneMeta);
}
const MAX_EDGE_SANITIZE_BYTES=25_165_824;
async function proxyFetch(url,headers,provider,env,request=null,hygieneMeta={}){
  const upstreamHeaders={...(headers||{})};
  const rangeHdr=request?.headers?.get('Range');
  if(rangeHdr&&/^bytes=\d*-\d*$/u.test(rangeHdr.trim()))upstreamHeaders.Range=rangeHdr.trim();
  const method=request?.method==='HEAD'?'HEAD':'GET';
  const response=await (env.MEDIA_FETCH||fetch)(url,{method,headers:upstreamHeaders,redirect:'manual'});
  if(response.status>=300&&response.status<400)throw new MediaRuntimeError('media_asset_redirect_rejected','Asset redirects are rejected.',502);
  if(response.status===416){
    const cr=response.headers.get('Content-Range');
    return new Response(null,{status:416,headers:{...(cr?{'Content-Range':cr}:{}),'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'}});
  }
  if(!response.ok&&response.status!==206)throw new MediaRuntimeError('media_asset_unavailable','Provider asset is unavailable.',502);
  const type=(response.headers.get('Content-Type')||'').split(';')[0].toLowerCase(),safeTypes=new Set(['image/png','image/jpeg','image/webp','video/mp4','video/webm']);
  if(!safeTypes.has(type))throw new MediaRuntimeError('media_asset_type_invalid','Provider asset type is invalid.',502);
  const length=Number(response.headers.get('Content-Length'));
  if(!Number.isInteger(length)||length<1||length>MAX_PROXY_BYTES)throw new MediaRuntimeError('media_asset_size_invalid','Provider asset requires a known size up to 128 MiB.',502);
  const reqUrl=request?new URL(request.url):null;
  const isDownload=reqUrl?.searchParams?.get('download')==='1';
  const naturalName=buildNaturalAssetFilename({mediaType:hygieneMeta.mediaType||(type.startsWith('video/')?'video':'image'),mimeType:type,createdAt:hygieneMeta.createdAt,seed:hygieneMeta.seed||url,index:hygieneMeta.index||0});
  const outHeaders={'Content-Type':type,'Content-Disposition':`${isDownload?'attachment':'inline'}; filename="${naturalName}"`,'Content-Length':String(length),'Accept-Ranges':'bytes','Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff','X-CHL-Media-Hygiene':'natural-filename'};
  const contentRange=response.headers.get('Content-Range');
  if(response.status===206&&contentRange)outHeaders['Content-Range']=contentRange;
  // Strip container metadata cleanly on full non-Range GETs <= 24 MiB (images & full MP4 exports)
  if(method==='GET'&&response.status===200&&!rangeHdr&&length<=MAX_EDGE_SANITIZE_BYTES&&type!=='video/webm'){
    const rawBuf=new Uint8Array(await response.arrayBuffer());
    const cleaned=sanitizeMediaBytes(rawBuf,type);
    outHeaders['Content-Length']=String(cleaned.bytes.byteLength);
    outHeaders['X-CHL-Media-Hygiene']='stripped-natural';
    return new Response(cleaned.bytes,{status:200,headers:outHeaders});
  }
  return new Response(method==='HEAD'?null:response.body,{status:response.status===206?206:200,headers:outHeaders});
}

function buildMcpPromptPair(projectRow, snapshot, mediaType, parameters, promptText, negativeText, conceptId, extra = {}) {
  const ratio = parameters.aspectRatio || '9:16';
  const durationS = mediaType === 'video' ? Number(parameters.duration || 15) : null;
  const dims = ratio === '16:9' ? [1920, 1080] : ratio === '1:1' ? [1080, 1080] : [1080, 1920];
  const promptId = `mp_${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const negativePromptId = `np_${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const orderedSources = [...snapshot.rows].sort((a, b) => Number(a.source_slot || 0) - Number(b.source_slot || 0));
  const sourceEvidence = orderedSources.map((r, i) => ({
    evidenceId: `ev_${i + 1}`,
    kind: r.kind === 'packaging' ? 'packaging_photo' : 'product_photo',
    filename: r.filename || `s0_${i + 1}`,
    contentHash: r.content_hash,
    hashStatus: 'verified_bytes',
    productEvidence: true,
    reviewStatus: 'unverified'
  }));
  const productLockRefs = orderedSources.map((r, i) => ({
    evidenceRef: `ev_${i + 1}`,
    role: r.kind === 'packaging' ? 'packaging_identity' : 'product_identity',
    fidelity: 'exact'
  }));
  const cleanPrompt = String(promptText || '').trim().slice(0, (parameters.promptMode === 'raw_multishot_drama' || parameters.promptMode === 'raw_drama_image') ? 12000 : 6000);
  const cleanNeg = String(negativeText || 'distorted product shape, double-sided or inverted working parts, altered label typography, medical symbols, blurry artifacts').trim().slice(0, 2000);
  const userLock = extra.productLock && typeof extra.productLock === 'object' ? extra.productLock : {};
  const mustKeep = Array.isArray(extra.mustKeep) ? extra.mustKeep.filter((x) => typeof x === 'string' && x.trim()) : [];
  const forbiddenChanges = Array.isArray(extra.forbiddenChanges) ? extra.forbiddenChanges.filter((x) => typeof x === 'string' && x.trim()) : [];
  const observedFeatures = Array.isArray(extra.observedFeatures) ? extra.observedFeatures.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).filter(Boolean).slice(0, 10) : [];
  const extraNegs = Array.isArray(extra.negativeConstraints) ? extra.negativeConstraints.filter((x) => typeof x === 'string' && x.trim()) : [];
  const toArr = (v, fallback) => (Array.isArray(v) && v.length ? v.map(String) : fallback);
  const negativeConstraints = [
    { severity: 'hard', category: 'product_identity', instruction: cleanNeg },
    ...forbiddenChanges.map((item) => ({ severity: 'hard', category: 'product_identity', instruction: `FORBIDDEN CHANGE: ${item}` })),
    ...extraNegs.map((item) => ({ severity: 'hard', category: 'product_geometry', instruction: item }))
  ];
  const megaPrompt = {
    schemaVersion: '1.0.0',
    promptId,
    revision: 1,
    mediaType,
    approvedClaims: [],
    sourceEvidence,
    productLock: {
      identity: String(userLock.identity || projectRow.product || projectRow.name || 'Product'),
      geometry: toArr(userLock.geometry, [
        `Match ALL ${orderedSources.length} supplied S0 product reference photos (图1..图${orderedSources.length}) with exact shape, anatomy, and proportions`,
        ...mustKeep.slice(0, 6)
      ]),
      materials: toArr(userLock.materials, [
        'Preserve authentic surface finish, texture, and material boundaries from S0 references',
        ...observedFeatures.slice(0, 4)
      ]),
      distinctiveFeatures: toArr(userLock.distinctiveFeatures || userLock.distinctive_features, mustKeep.slice(0, 8)),
      packaging: toArr(userLock.packaging, ['Preserve exact packaging box, colors, and typography when shown']),
      logo: toArr(userLock.logo, ['Keep real brand markings unchanged']),
      exactText: toArr(userLock.exactText || userLock.exact_text, []),
      ...(Array.isArray(userLock.referenceSlotMeta) && userLock.referenceSlotMeta.length ? { referenceSlotMeta: userLock.referenceSlotMeta } : {}),
      ...(userLock.useOrientation || userLock.use_orientation ? { useOrientation: userLock.useOrientation || userLock.use_orientation } : {}),
      references: productLockRefs
    },
    strategy: {
      objective: `MCP concept production (${conceptId || 'C01'})`,
      audience: { statement: projectRow.market || 'Vietnam social commerce shoppers' },
      motivator: { statement: cleanPrompt.slice(0, 240) },
      painPoint: { statement: 'Visible product demonstration from real S0 references' },
      useCase: { statement: 'Editorial still-life / hand-only real product showcase' },
      hook: { mechanism: 'visual_demo', promise: cleanPrompt.slice(0, 240), claimRefs: [] }
    },
    taste: {
      direction: 'warm editorial luxury documentary',
      mood: ['authentic', 'tactile', 'trustworthy'],
      palette: ['warm stone', 'natural wood', 'soft cream'],
      lighting: ['soft natural daylight'],
      photography: ['clean macro and medium product framing'],
      antiGenericRules: ['preserve exact S0 product geometry and materials', 'no synthetic neon artifacts']
    },
    creative: mediaType === 'video' ? {
      durationS,
      fps: 30,
      continuityRules: ['keep exact product proportions and wood/bristle details across the entire clip'],
      audioPolicy: { music: false, voiceover: false },
      shots: [{
        shotId: 's1',
        startS: 0,
        endS: durationS,
        visual: cleanPrompt,
        camera: 'smooth handheld macro push-in and tactile reveal',
        action: cleanPrompt.slice(0, 600),
        continuity: ['preserve exact product from S0 reference images'],
        audio: [],
        textOverlays: []
      }]
    } : {
      scene: cleanPrompt,
      composition: 'editorial vertical 9:16 product hero framing',
      camera: 'macro tactile product photography',
      subjectAction: cleanPrompt.slice(0, 600),
      supportingProps: ['warm travertine stone', 'soft natural linen'],
      textOverlays: []
    },
    output: { aspectRatio: ratio, widthPx: dims[0], heightPx: dims[1], colorSpace: 'sRGB' },
    provenance: { projectId: projectRow.id, sourceSnapshotId: snapshot.id, authoredVia: 'mcp_antigravity', conceptId: conceptId || null }
  };
  const negativePrompt = {
    schemaVersion: '1.0.0',
    negativePromptId,
    megaPromptId: promptId,
    megaPromptRevision: 1,
    mediaType,
    constraints: negativeConstraints,
    provenance: { projectId: projectRow.id, sourceSnapshotId: snapshot.id, authoredVia: 'mcp_antigravity' }
  };
  return { megaPrompt, negativePrompt };
}

async function mcpSubmitMedia(input, env) {
  if (String(env.WORKFLOW_MEDIA_EXECUTION_ENABLED || '').trim().toLowerCase() !== 'true') {
    throw new MediaRuntimeError('media_execution_disabled', 'Media execution is disabled.', 409);
  }
  const projectId = requiredId(input.projectId, 'projectId');
  const provider = String(input.provider || 'apimart').trim().toLowerCase();
  const mediaType = String(input.mediaType || '').trim().toLowerCase();
  const modelId = String(input.modelId || '').trim();
  const conceptId = typeof input.conceptId === 'string' ? input.conceptId.trim().slice(0, 40) : 'C01';
  let promptText = String(input.prompt || '').trim();
  const idem = requiredId(input.idempotencyKey || `mcp-${projectId}-${mediaType}-${Date.now()}`, 'idempotencyKey');
  if (!mediaCredentialProviders().includes(provider) || !['image', 'video'].includes(mediaType) || !/^[a-zA-Z0-9._/-]{3,200}$/u.test(modelId)) {
    throw new MediaRuntimeError('validation_failed', 'provider, mediaType, and modelId are required.', 400);
  }

  const projRow = await env.AUTH_DB.prepare('SELECT id, name, product, market FROM production_projects WHERE id = ?').bind(projectId).first();
  if (!projRow) throw new MediaRuntimeError('project_not_found', 'Project was not found.', 404);

  const existing = await env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE project_id=? AND idempotency_key=?').bind(projectId, idem).first();
  if (existing) return json({ idempotent: true, job: resultDto(existing) });

  // Owner-mandated skill gate: media may only be generated for a variant of the latest
  // AHMC concept pack that passed `ad-hook-meat-cta-engine` gate checks.
  const packRow = await env.AUTH_DB.prepare('SELECT * FROM ahmc_concept_packs WHERE project_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1').bind(projectId).first().catch(() => null);
  if (!packRow) throw new MediaRuntimeError('ahmc_pack_required', 'Push an ad-hook-meat-cta-engine concept pack (chl_push_concept_pack) and pass the AHMC gate before generating media.', 409);
  if (Number(packRow.gate_pass) !== 1) throw new MediaRuntimeError('ahmc_gate_failed', 'The latest AHMC concept pack failed the skill gate. Fix the pack and push again.', 409, { packId: packRow.id, gate: parse(packRow.gate_json, {}) });
  const pack = parse(packRow.pack_json, {}) || {};
  const variant = (Array.isArray(pack.variants) ? pack.variants : []).find((v) => v && v.id === conceptId);
  if (!variant) throw new MediaRuntimeError('ahmc_variant_not_found', `concept_id ${conceptId} is not a variant of the latest AHMC concept pack.`, 409, { packId: packRow.id, variants: (pack.variants || []).map((v) => v.id) });
  if (variant.requires_unverified_claim === true) {
    throw new MediaRuntimeError('ahmc_claim_unverified', `Variant ${conceptId} depends on a product claim that no real S0 photo proves yet. Upload the real evidence photo first.`, 409, { blocked: pack.product_truth?.unverified_claims_blocked || [] });
  }
  if (promptText.length < 10) promptText = String((mediaType === 'video' ? variant.video_prompt : variant.image_prompt) || '').trim();
  if (promptText.length < 10) throw new MediaRuntimeError('validation_failed', 'prompt must be at least 10 characters.', 400);

  const fullSnapshot = await currentSources(env, projectId);
  const truth = pack.product_truth || {};
  const isRawDramaImage = mediaType === 'image' && input.parameters?.promptMode === 'raw_drama_image';
  const isRawMultiShotDrama = mediaType === 'video' && input.parameters?.promptMode === 'raw_multishot_drama';
  // Deterministic Research Ergonomic Grip Guard (v0.48.2): block prompts instructing mid-shaft/neck/head grip on tail-grip products BEFORE spending provider credits!
  if (!isRawDramaImage && !isRawMultiShotDrama) {
    const gripCheck = auditPromptErgonomicGrip(promptText, truth);
    if (!gripCheck.ok) {
      throw new MediaRuntimeError('prompt_ergonomic_grip_violation', `Prompt violates product research ergonomic grip rules: ${gripCheck.errors.join(' | ')}`, 422, { errors: gripCheck.errors });
    }
  }
  const hasExplicitSlots = Array.isArray(input.referenceSlots);
  const requestedSlotsRaw = hasExplicitSlots ? input.referenceSlots : (Array.isArray(variant.reference_slots) ? variant.reference_slots : null);
  const requestedSlots = requestedSlotsRaw ? requestedSlotsRaw.map(Number).filter(Number.isInteger) : null;
  const excludedSlots = new Set((Array.isArray(truth.reference_slots) ? truth.reference_slots : []).filter((r) => String(r?.use || '').toLowerCase() === 'exclude').map((r) => Number(r.slot)));
  let refRows = fullSnapshot.rows.filter((r) => !excludedSlots.has(Number(r.source_slot)));
  if (isRawDramaImage && hasExplicitSlots && input.referenceSlots.length === 0) {
    refRows = [];
  } else if (requestedSlots && requestedSlots.length) {
    refRows = requestedSlots.map((slot) => fullSnapshot.rows.find((r) => Number(r.source_slot) === slot)).filter(Boolean);
  }
  // Helper: resolve completed image asset URL / data URL from a same-project media_runtime_jobs ID
  async function loadApprovedImageUrl(jobIdStr, fieldName) {
    const jid = requiredId(jobIdStr, fieldName);
    const jRow = await env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE id=? AND project_id=?').bind(jid, projectId).first();
    if (!jRow || jRow.media_type !== 'image' || jRow.status !== 'complete') {
      throw new MediaRuntimeError(`${fieldName}_invalid`, `${fieldName} must reference a completed image job in this project.`, 409, { [fieldName]: jid });
    }
    const jResult = parse(jRow.result_json, {}) || {};
    let jUrl = '';
    if (jResult.urls?.[0]) {
      jUrl = validateProviderAssetUrl(jRow.provider, jResult.urls[0]).toString();
    } else if (jResult.inline?.[0]) {
      const item = jResult.inline[0];
      let b64 = item.base64 || '';
      if (item.chunked) {
        const chunks = await rows(env.AUTH_DB.prepare('SELECT base64_chunk FROM media_result_chunks WHERE job_id=? AND asset_index=0 ORDER BY chunk_index').bind(jRow.id));
        b64 = chunks.map((c) => c.base64_chunk).join('');
      }
      if (b64) jUrl = `data:${item.mediaType || 'image/png'};base64,${b64}`;
    }
    if (!jUrl) {
      throw new MediaRuntimeError(`${fieldName}_asset_missing`, `Approved image bytes for ${fieldName} are unavailable.`, 409, { [fieldName]: jid });
    }
    return { row: jRow, url: jUrl };
  }

  // Optional ordered reference_job_ids (1..16 completed image mjob_* IDs in same project) — bypasses 20-slot source_images cap for multi-episode drama series while preserving exact @Image1..@ImageN order
  const rawRefJobIds = Array.isArray(input.referenceJobIds)
    ? input.referenceJobIds
    : (Array.isArray(input.reference_job_ids) ? input.reference_job_ids : null);
  if (rawRefJobIds && rawRefJobIds.length) {
    if (rawRefJobIds.length > 16) {
      throw new MediaRuntimeError('reference_job_ids_limit', 'referenceJobIds supports at most 16 completed image job IDs.', 400);
    }
    const resolvedJobRefs = [];
    for (let idx = 0; idx < rawRefJobIds.length; idx += 1) {
      const loaded = await loadApprovedImageUrl(rawRefJobIds[idx], 'referenceJobIds');
      resolvedJobRefs.push({
        id: `refjob_${loaded.row.id}_${idx}`,
        kind: 'product',
        source_slot: idx + 1,
        refRole: 'approved_job_reference',
        filename: `approved_ref_${idx + 1}_${loaded.row.id}.png`,
        content_hash: `job:${loaded.row.id}`,
        data_url: loaded.url,
        fromApprovedJob: true
      });
    }
    refRows = (hasExplicitSlots && input.referenceSlots.length > 0)
      ? [...resolvedJobRefs, ...refRows]
      : resolvedJobRefs;
  }

  // Optional 1:1 Clone Pose/Composition Reference (original extracted video frame) & Hero Character Identity Lock (from Shot #1)
  const clonePinnedRefs = [];
  const rawPoseRef = String(input.poseReferenceDataUrl || input.pose_reference_data_url || '').trim();
  if (mediaType === 'image' && rawPoseRef) {
    if (!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/u.test(rawPoseRef) || rawPoseRef.length > 1_800_000) {
      throw new MediaRuntimeError('pose_reference_invalid', 'pose_reference_data_url must be a valid base64 jpeg/png/webp data URL under 1.8 MB.', 400);
    }
    clonePinnedRefs.push({
      id: `pose_${(await hash(rawPoseRef.slice(0, 4096))).slice(0, 12)}`,
      kind: 'product',
      source_slot: -2,
      refRole: 'pose_reference',
      filename: 'original_extracted_frame_pose_ref.jpg',
      content_hash: `pose:${(await hash(rawPoseRef.slice(0, 4096))).slice(0, 16)}`,
      data_url: rawPoseRef,
      fromApprovedJob: true
    });
  }
  const rawCharRefId = String(input.characterRefJobId || input.character_ref_job_id || '').trim();
  if (mediaType === 'image' && rawCharRefId) {
    const charLoaded = await loadApprovedImageUrl(rawCharRefId, 'characterRefJobId');
    clonePinnedRefs.push({
      id: `char_${charLoaded.row.id}`,
      kind: 'product',
      source_slot: -1,
      refRole: 'character_reference',
      filename: `hero_character_lock_${charLoaded.row.id}.png`,
      content_hash: `char:${charLoaded.row.id}`,
      data_url: charLoaded.url,
      fromApprovedJob: true
    });
  }

  // Optional Frame-0 First-Frame I2V lock from an approved completed image job of this same project (e.g. Node 05 -> Node 06)
  const rawFirstFrameId = String(input.firstFrameJobId || input.first_frame_job_id || '').trim();
  if (mediaType === 'video' && rawFirstFrameId) {
    const ffLoaded = await loadApprovedImageUrl(rawFirstFrameId, 'firstFrameJobId');
    const firstFrameSource = {
      id: `ff_${ffLoaded.row.id}`,
      kind: 'product',
      source_slot: 0,
      refRole: 'approved_first_frame',
      filename: `approved_keyframe_${ffLoaded.row.id}.png`,
      content_hash: `job:${ffLoaded.row.id}`,
      data_url: ffLoaded.url,
      fromApprovedJob: true
    };
    const firstFrameOnly = input.firstFrameOnly === true || input.first_frame_only === true;
    refRows = firstFrameOnly ? [firstFrameSource] : [firstFrameSource, ...refRows];
  } else if (!isRawDramaImage && input.parameters?.promptMode !== 'raw_multishot_drama' && isPackagingScene(promptText, []) && !refRows.some((r) => r.kind === 'packaging')) {
    const pkgRows = fullSnapshot.rows
      .filter((r) => r.kind === 'packaging' && !excludedSlots.has(Number(r.source_slot)))
      .sort((a, b) => Number(b.source_slot) - Number(a.source_slot));
    if (pkgRows[0]) refRows.push(pkgRows[0]);
  }
  if (clonePinnedRefs.length) {
    if (!isRawDramaImage && !refRows.some((r) => r.kind === 'product')) {
      throw new MediaRuntimeError('product_source_required', 'At least one real S0 product photo is still required alongside pose/character references.', 409);
    }
    refRows = [...clonePinnedRefs, ...refRows];
  }
  const snapshot = { ...fullSnapshot, rows: refRows };
  if (!isRawDramaImage && !snapshot.rows.some((r) => r.kind === 'product')) {
    throw new MediaRuntimeError('product_source_required', 'Upload at least one real product photo S0 first.', 409);
  }

  const pEnv = await credentialEnv(env, provider);
  const found = (await discoverMediaModels(provider, mediaType, pEnv, { ...fetchOptions(env), allowFallback: true })).models.find((m) => m.modelId === modelId);
  if (!found || !found.adapterImplemented) {
    throw new MediaRuntimeError('media_model_adapter_unavailable', 'Selected model is unavailable or has no product-reference adapter.', 409);
  }

  const parameters = normalizeParameters(mediaType, input.parameters || (mediaType === 'video' ? { aspectRatio: '9:16', duration: 15, totalDuration: 15, resolution: '720p', generateAudio: false } : { aspectRatio: '9:16', resolution: '1k' }));
  const budget = await ensureBudget(env, projectId);
  if (budget.state !== 'active' || Number(budget.max_job_microusd) <= 0) {
    throw new MediaRuntimeError('media_budget_not_active', 'Set an active non-zero media budget for this project first.', 409);
  }

  const [analyzeRow, researchRow, evgRow] = await Promise.all([
    env.AUTH_DB.prepare("SELECT output_json FROM workflow_stage_outputs WHERE project_id=? AND stage='analyze' AND status IN ('complete','imported') ORDER BY created_at DESC LIMIT 1").bind(projectId).first().catch(() => null),
    env.AUTH_DB.prepare("SELECT output_json FROM workflow_stage_outputs WHERE project_id=? AND stage='research' AND status IN ('complete','imported') ORDER BY created_at DESC LIMIT 1").bind(projectId).first().catch(() => null),
    env.AUTH_DB.prepare('SELECT payload_json FROM evg_handoffs WHERE project_id=? ORDER BY created_at DESC LIMIT 1').bind(projectId).first().catch(() => null)
  ]);
  const analyzeOut = parse(analyzeRow?.output_json, {}) || {};
  const researchOut = parse(researchRow?.output_json, {}) || {};
  const researchErgo = researchOut?.synthesis?.usageErgonomics || analyzeOut?.usageErgonomics || null;
  const evgPayload = parse(evgRow?.payload_json, {}) || {};
  const firstPlanTruth = evgPayload?.['04_video_plan']?.plans?.[0]?.product_truth || {};
  const truthLock = {
    identity: truth.identity,
    geometry: [
      ...(truth.dimensions ? [`EXACT PROPORTIONS: total length ${truth.dimensions.total_length_cm} cm; head ${truth.dimensions.head_length_cm} cm long${truth.dimensions.head_width_cm ? ` x ${truth.dimensions.head_width_cm} cm wide` : ''}; bristle pad ${truth.dimensions.pad_diameter_cm || '?'} cm; handle ≈ ${truth.dimensions.handle_to_head_ratio}x the head length; ${truth.dimensions.jute_wrap_position || ''}`] : []),
      ...(Array.isArray(truth.geometry) ? truth.geometry : [])
    ],
    materials: truth.materials,
    distinctiveFeatures: truth.distinctive_features,
    referenceSlotMeta: Array.isArray(truth.reference_slots) ? truth.reference_slots : [],
    howToUseErgonomics: truth.how_to_use_ergonomics || researchErgo || undefined,
    useOrientation: {
      ...(researchErgo?.primaryGripZone ? { grip: researchErgo.primaryGripZone } : {}),
      ...(truth.use_orientation || {})
    }
  };
  const promotedFromId = typeof (input.goldenPromptId || input.promotedFromId || input.promoted_from_id) === 'string'
    ? String(input.goldenPromptId || input.promotedFromId || input.promoted_from_id).trim().slice(0, 128)
    : '';
  let goldenRow = null;
  if (promotedFromId) {
    goldenRow = await env.AUTH_DB.prepare('SELECT id, product_lock_json, negative_prompt_json FROM golden_prompt_library WHERE id=?')
      .bind(promotedFromId).first().catch(() => null);
  }
  const goldenLock = parse(goldenRow?.product_lock_json, {}) || {};
  const goldenNegs = (parse(goldenRow?.negative_prompt_json, {})?.constraints || [])
    .map((c) => (typeof c === 'string' ? c : c?.instruction))
    .filter((s) => typeof s === 'string' && s.trim());

  const userLock = input.productLock || input.product_lock || {};
  const mergedLock = {
    ...truthLock,
    ...Object.fromEntries(Object.entries(goldenLock).filter(([k, v]) => k !== 'references' && v != null && !(Array.isArray(v) && !v.length))),
    ...Object.fromEntries(Object.entries(userLock).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length)))
  };
  // Verified AHMC product_truth ALWAYS outranks stale pre-S0-audit evg_handoffs.firstPlanTruth!
  const cleanMustKeep = Array.isArray(truth.must_keep) && truth.must_keep.length ? truth.must_keep : (firstPlanTruth.must_keep || []);
  const cleanForbidden = Array.isArray(truth.forbidden_changes) && truth.forbidden_changes.length ? truth.forbidden_changes : (firstPlanTruth.forbidden_changes || []);
  const pair = buildMcpPromptPair(projRow, snapshot, mediaType, parameters, promptText, input.negativePrompt, conceptId, {
    productLock: mergedLock,
    negativeConstraints: [...new Set([
      ...(Array.isArray(variant.negative_constraints) ? variant.negative_constraints : []),
      ...goldenNegs,
      ...(Array.isArray(input.negativeConstraints || input.negative_constraints) ? (input.negativeConstraints || input.negative_constraints) : [])
    ])],
    mustKeep: cleanMustKeep,
    forbiddenChanges: cleanForbidden,
    observedFeatures: analyzeOut.observedFeatures || []
  });
  const selection = { provider, mediaType, modelId, parameters };
  const compiled = compileMediaInput(pair, selection, snapshot.rows);
  const t = now();

  const draftId = makeId('draft');
  await env.AUTH_DB.prepare(`INSERT INTO workflow_drafts
    (id, project_id, draft_type, title, payload_json, revision, status, validation_status, authoring_trust, source_snapshot_id, stale, created_at, updated_at)
    VALUES (?, ?, 'prompt_pair', ?, ?, 1, 'draft', 'valid', 'unverified_external', ?, 0, ?, ?)`)
    .bind(draftId, projectId, `MCP ${mediaType} prompt · ${conceptId} (${modelId})`.slice(0, 140), JSON.stringify(pair), snapshot.id, t, t).run();

  await env.AUTH_DB.prepare(`INSERT INTO media_node_settings
    (project_id, node_id, provider, media_type, model_id, parameters_json, revision, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(project_id, node_id) DO UPDATE SET
      provider=excluded.provider, media_type=excluded.media_type, model_id=excluded.model_id,
      parameters_json=excluded.parameters_json, revision=media_node_settings.revision+1, updated_at=excluded.updated_at`)
    .bind(projectId, mediaType, provider, mediaType, modelId, JSON.stringify(parameters), t, t).run();
  const setting = await getSetting(env, projectId, mediaType);

  const fingerprint = await hash(stable({ draftId, provider, modelId, compiled }));
  const quoteId = makeId('mq');
  const imageReserveCap = modelId === 'muse-image-2-ext'
    ? 15_000
    : modelId === 'gpt-image-2.6-ext'
      ? 50_000
      : modelId === 'minimax-h3/image-edit'
        ? 40_000
        : 150_000;
  const clipDur = Number(parameters.duration || 15);
  const is2kRes = /^2k|4k$/i.test(String(parameters.resolution || ''));
  const videoReserveCap = /omni-1\.2-flash|omni-flash-1-2/i.test(modelId)
    ? Math.min(1_200_000, Math.ceil(clipDur * 65_000))
    : /^muse-video/i.test(modelId)
      ? Math.min(600_000, Math.max(150_000, Math.ceil(clipDur * 22_000)))
      : /hailuo-2\.3-fast/i.test(modelId)
        ? Math.min(450_000, Math.ceil(clipDur * 35_000))
        : /minimax-h3\/reference-to-video/i.test(modelId)
          ? Math.ceil(clipDur * (is2kRes ? 70_000 : 44_000))
          : Number(budget.max_job_microusd);
  const reserve = mediaType === 'image'
    ? Math.min(Number(budget.max_job_microusd), imageReserveCap)
    : Math.min(Number(budget.max_job_microusd), videoReserveCap);
  const authoredVia = input.authoredVia === 'cloud_provider_direct' ? 'cloud_provider_direct' : 'mcp_antigravity';
  await env.AUTH_DB.prepare(`INSERT INTO media_quotes
    (id, project_id, node_id, draft_id, selection_revision, provider, media_type, model_id, input_hash, request_json, estimated_microusd, reserved_microusd, estimate_source, hard_provider_cap, status, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 'project_job_ceiling', 0, 'consumed', ?, ?)`)
    .bind(quoteId, projectId, mediaType, draftId, Number(setting.revision), provider, mediaType, modelId, fingerprint, JSON.stringify({ sourceSnapshotId: snapshot.id, conceptId, authoredVia, productReferenceCount: snapshot.rows.length, resolution: parameters.resolution || null, ...(promotedFromId ? { promotedFromId } : {}) }), reserve, t + QUOTE_TTL, t).run();

  const jobId = makeId('mjob');
  try {
    await env.AUTH_DB.prepare(`INSERT INTO media_runtime_jobs
      (id, project_id, node_id, quote_id, draft_id, provider, media_type, model_id, request_fingerprint, idempotency_key, status, reserved_microusd, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reserved', ?, ?, ?)`)
      .bind(jobId, projectId, mediaType, quoteId, draftId, provider, mediaType, modelId, fingerprint, idem, reserve, t, t).run();
  } catch (error) {
    const msg = String(error?.message || '');
    if (msg.includes('media_budget_')) throw new MediaRuntimeError(msg.match(/media_[a-z_]+/)?.[0] || 'media_budget_rejected', 'Budget reservation failed.', 409);
    throw error;
  }

  let submitted;
  try {
    submitted = await submitMedia(provider, mediaType, modelId, compiled, pEnv, fetchOptions(env));
  } catch (error) {
    const providerStatus = error?.details?.providerStatus;
    const definite = Number.isInteger(providerStatus) && providerStatus >= 400 && providerStatus < 500 && providerStatus !== 408;
    await env.AUTH_DB.prepare('UPDATE media_runtime_jobs SET status=?, hold_reason=?, updated_at=? WHERE id=?')
      .bind(definite ? 'failed' : 'held', error.code || 'media_submit_unknown', now(), jobId).run();
    throw new MediaRuntimeError(definite ? 'media_submit_rejected' : 'media_submit_outcome_unknown', error.message || 'Media submit failed.', definite ? error.status : 409, { jobId, providerStatus });
  }

  await env.AUTH_DB.prepare('UPDATE media_runtime_jobs SET status=?, provider_job_id=?, provider_state_json=?, updated_at=? WHERE id=?')
    .bind(submitted.synchronous ? 'processing' : 'submitted', submitted.providerJobId, JSON.stringify({ accepted: true, pollFailures: 0, authoredVia, conceptId, ...(promotedFromId ? { promotedFromId } : {}) }), now(), jobId).run();
  if (goldenRow?.id) {
    await env.AUTH_DB.prepare('UPDATE golden_prompt_library SET promoted_count = promoted_count + 1, updated_at=? WHERE id=?')
      .bind(now(), goldenRow.id).run().catch(() => {});
  }
  let row = await loadJob(env, jobId);
  if (submitted.synchronous) row = await finishResult(env, row, submitted.payload);
  return json({ idempotent: false, draftId, conceptId, job: resultDto(row) }, 201);
}

const MAX_PACK_BODY = 786_432;
async function pushConceptPack(input, env, origin) {
  const projectId = requiredId(input.projectId, 'projectId');
  await project(env, projectId);
  const pack = input.pack && typeof input.pack === 'object' ? input.pack : input;
  const evgRow = await env.AUTH_DB.prepare('SELECT payload_json FROM evg_handoffs WHERE project_id=? ORDER BY created_at DESC LIMIT 1').bind(projectId).first().catch(() => null);
  const intake = (parse(evgRow?.payload_json, {}) || {})['01_nguon_that'] || {};
  const gate = evaluateAhmcPack(pack, intake);
  const id = makeId('ahmc'), t = now();
  await env.AUTH_DB.prepare(`INSERT INTO ahmc_concept_packs (id, project_id, sku, pack_version, skill, author, pack_json, gate_json, gate_pass, origin, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, projectId, String(pack.sku || intake.sku || 'UNKNOWN').slice(0, 80), String(pack.pack_version || AHMC_PACK_VERSION).slice(0, 80), String(pack.skill || '').slice(0, 120), String(pack.author || '').slice(0, 120) || null, JSON.stringify(pack), JSON.stringify(gate), gate.pass ? 1 : 0, origin, t).run();
  return json({ packId: id, projectId, gatePass: gate.pass, gate }, gate.pass ? 201 : 422);
}

export async function handleMcpMedia(request, env) {
  try {
    const url = new URL(request.url), path = url.pathname;
    if (path === '/api/integrations/mcp/projects' && request.method === 'GET') {
      const projectRows = await rows(env.AUTH_DB.prepare('SELECT id, name, product, market, updated_at FROM production_projects ORDER BY updated_at DESC LIMIT 30'));
      const enriched = await Promise.all(projectRows.map(async (p) => {
        const [budget, srcCount, jobCount] = await Promise.all([
          budgetSnapshot(env, p.id).catch(() => null),
          env.AUTH_DB.prepare('SELECT COUNT(*) AS count FROM workflow_sources WHERE project_id=?').bind(p.id).first().catch(() => ({ count: 0 })),
          env.AUTH_DB.prepare("SELECT COUNT(*) AS count FROM media_runtime_jobs WHERE project_id=? AND status='complete'").bind(p.id).first().catch(() => ({ count: 0 }))
        ]);
        return {
          projectId: p.id,
          name: p.name,
          product: p.product,
          market: p.market,
          s0SourceCount: Number(srcCount?.count || 0),
          completedMediaCount: Number(jobCount?.count || 0),
          mediaBudget: budget ? { totalUsd: budget.totalUsd, maxPerJobUsd: budget.maxPerJobUsd, usedUsd: budget.usedUsd, remainingUsd: budget.remainingUsd, state: budget.state } : null,
          updatedAt: Number(p.updated_at)
        };
      }));
      return json({ projects: enriched });
    }
    if (path === '/api/integrations/mcp/media' && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId'), 'projectId');
      await project(env, projectId);
      const [budget, snapshot, jobRows] = await Promise.all([
        budgetSnapshot(env, projectId),
        currentSources(env, projectId).catch(() => ({ id: null, rows: [] })),
        rows(env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE project_id=? ORDER BY created_at DESC LIMIT 50').bind(projectId))
      ]);
      return json({
        projectId,
        budget,
        sourceSnapshotId: snapshot.id,
        sources: snapshot.rows.map((r) => ({ id: r.id, kind: r.kind, filename: r.filename, contentHash: r.content_hash, slot: Number(r.source_slot) })),
        jobs: jobRows.map(resultDto)
      });
    }
    if (path === '/api/integrations/mcp/media/budget' && request.method === 'GET') {
      return await getBudget(env, url);
    }
    if (path === '/api/integrations/mcp/media/budget' && (request.method === 'PUT' || request.method === 'POST')) {
      return await saveBudget(await boundedJson(request), env);
    }
    if (path === '/api/integrations/mcp/media/submit' && request.method === 'POST') {
      return await mcpSubmitMedia(await boundedJson(request, MAX_MCP_MEDIA_BODY), env);
    }
    const poll = path.match(/^\/api\/integrations\/mcp\/media\/([A-Za-z0-9._:-]+)\/poll$/u);
    if (poll && request.method === 'POST') return await pollJob(env, poll[1]);
    const resolve = path.match(/^\/api\/integrations\/mcp\/media\/([A-Za-z0-9._:-]+)\/resolve$/u);
    if (resolve && request.method === 'POST') return await resolveHeldJob(env, resolve[1], await boundedJson(request), 'mcp_api_token');
    const vqa = path.match(/^\/api\/integrations\/mcp\/media\/([A-Za-z0-9._:-]+)\/vision-qa$/u);
    if (vqa && request.method === 'POST') {
      const row = await loadJob(env, vqa[1]);
      const qa = await runVisionQaGate(env, row.id, row.project_id);
      const saved = await autoSaveCompletedJob(env, row.id, {
        qaVerdict: qa.pass ? 'pass' : 'needs_retest',
        lessonsTags: qa.pass ? ['vision_qa_passed'] : ['vision_qa_rejected', ...(qa.hardFails || [])],
        notes: qa.pass
          ? `Vision QA PASS (${qa.score}/100 · ${qa.inspectorModel})`
          : `Vision QA REJECTED (${qa.score}/100 · ${qa.inspectorModel}): ${(qa.defects || []).join(' | ')}`
      }, 'vision_qa_mcp');
      return json({ ok: true, jobId: row.id, qa, goldenEntryId: saved?.id || null });
    }
    const mcpAsset = path.match(/^\/api\/integrations\/mcp\/media\/assets\/([A-Za-z0-9._:-]+)\/(\d+)$/u);
    if (mcpAsset && ['GET', 'HEAD'].includes(request.method)) {
      return await assetResponse(env, await loadJob(env, mcpAsset[1]), Number(mcpAsset[2]), request);
    }
    if (path === '/api/integrations/mcp/media/pricing' && request.method === 'GET') {
      const mediaType = url.searchParams.get('mediaType') === 'image' ? 'image' : 'video';
      const durationSeconds = Number(url.searchParams.get('duration') || 15);
      return json({ ok: true, ...buildModelPriceComparison({ mediaType, durationSeconds }) });
    }
    if (path === '/api/integrations/mcp/concept-pack' && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId'), 'projectId');
      await project(env, projectId);
      const row = await env.AUTH_DB.prepare('SELECT * FROM ahmc_concept_packs WHERE project_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1').bind(projectId).first();
      if (!row) return json({ projectId, pack: null, gate: null });
      return json({ projectId, packId: row.id, createdAt: Number(row.created_at), gatePass: Number(row.gate_pass) === 1, gate: parse(row.gate_json, {}), pack: parse(row.pack_json, {}) });
    }
    if (path === '/api/integrations/mcp/concept-pack' && request.method === 'POST') {
      return await pushConceptPack(await boundedJson(request, MAX_PACK_BODY), env, request.headers.get('Authorization') ? 'api_token' : 'session_ui');
    }
    return json({ error: 'mcp_media_route_not_found' }, 404);
  } catch (error) {
    const known = error instanceof MediaRuntimeError || error instanceof MediaProviderError;
    return json({ error: known ? error.code : 'media_runtime_unavailable', message: known ? error.message : 'Media runtime is unavailable.', ...(known && error.details ? { details: error.details } : {}) }, known ? error.status : 503);
  }
}

async function cloudProvidersStatus(env) {
  const providers = [];
  for (const provider of mediaCredentialProviders()) {
    let configured = false;
    try {
      const resolved = await credentialEnv(env, provider);
      const envKeyMap = {
        apimart: 'APIMART_API_KEY',
        kie: 'KIE_API_KEY',
        fal: 'FAL_API_KEY',
        openrouter: 'OPENROUTER_API_KEY',
        replicate: 'REPLICATE_API_TOKEN'
      };
      const k = envKeyMap[provider];
      configured = Boolean(resolved && k && String(resolved[k] || '').trim());
    } catch {
      configured = false;
    }
    providers.push({ provider, configured });
  }
  return json({
    ok: true,
    mediaExecutionEnabled: String(env.WORKFLOW_MEDIA_EXECUTION_ENABLED || '').trim().toLowerCase() === 'true',
    providers,
    configuredProviders: providers.filter((p) => p.configured).map((p) => p.provider)
  });
}

export function mediaCredentialProviders(){return ['openrouter','apimart','kie','fal','replicate'];}
export async function handleMedia(request,env){
  try{
    const url=new URL(request.url),path=url.pathname;
    if(path==='/api/media/pricing'&&request.method==='GET'){const mediaType=url.searchParams.get('mediaType')==='image'?'image':'video';const durationSeconds=Number(url.searchParams.get('duration')||15);return json({ok:true,...buildModelPriceComparison({mediaType,durationSeconds})});}
    if(path==='/api/media/cloud-providers'&&request.method==='GET')return await cloudProvidersStatus(env);
    if(path==='/api/media/concept-generate'&&request.method==='POST'){
      const body=await boundedJson(request);
      if(body.explicitConfirmation!==true)throw new MediaRuntimeError('confirmation_required','Cần xác nhận chi phí rõ ràng trước khi chạy qua Cloud Provider.',400);
      return await mcpSubmitMedia({...body,authoredVia:'cloud_provider_direct'},env);
    }
    if(path==='/api/media/catalog'&&request.method==='GET')return await catalog(request,env,url);if(path==='/api/media/settings'&&request.method==='GET')return await getSettings(env,url);if(path==='/api/media/settings'&&request.method==='POST')return await saveSetting(await boundedJson(request),env);if(path==='/api/media/budget'&&request.method==='GET')return await getBudget(env,url);if(path==='/api/media/budget'&&request.method==='POST')return await saveBudget(await boundedJson(request),env);if(path==='/api/media/quotes'&&request.method==='POST')return await createQuote(await boundedJson(request),env);if(path==='/api/media/jobs'&&request.method==='GET')return await listJobs(env,url);if(path==='/api/media/jobs'&&request.method==='POST')return await submitJob(await boundedJson(request),env);const job=path.match(/^\/api\/media\/jobs\/([A-Za-z0-9._:-]+)$/u);if(job&&request.method==='GET')return json({job:resultDto(await loadJob(env,job[1]))});const poll=path.match(/^\/api\/media\/jobs\/([A-Za-z0-9._:-]+)\/poll$/u);if(poll&&request.method==='POST')return await pollJob(env,poll[1]);const resolve=path.match(/^\/api\/media\/jobs\/([A-Za-z0-9._:-]+)\/resolve$/u);if(resolve&&request.method==='POST')return await resolveHeldJob(env,resolve[1],await boundedJson(request),'session_ui');const vqa=path.match(/^\/api\/media\/jobs\/([A-Za-z0-9._:-]+)\/vision-qa$/u);if(vqa&&request.method==='POST'){const row=await loadJob(env,vqa[1]);const qa=await runVisionQaGate(env,row.id,row.project_id);const saved=await autoSaveCompletedJob(env,row.id,{qaVerdict:qa.pass?'pass':'needs_retest',lessonsTags:qa.pass?['vision_qa_passed']:['vision_qa_rejected',...(qa.hardFails||[])],notes:qa.pass?`Vision QA PASS (${qa.score}/100 · ${qa.inspectorModel})`:`Vision QA REJECTED (${qa.score}/100 · ${qa.inspectorModel}): ${(qa.defects||[]).join(' | ')}`},'vision_qa_ui');return json({ok:true,jobId:row.id,qa,goldenEntryId:saved?.id||null});}const asset=path.match(/^\/api\/media\/assets\/([A-Za-z0-9._:-]+)\/(\d+)$/u);if(asset&&['GET','HEAD'].includes(request.method))return await assetResponse(env,await loadJob(env,asset[1]),Number(asset[2]),request);return json({error:'media_route_not_found'},404);
  }catch(error){const known=error instanceof MediaRuntimeError||error instanceof MediaProviderError;return json({error:known?error.code:'media_runtime_unavailable',message:known?error.message:'Media runtime is unavailable.',...(known&&error.details?{details:error.details}:{})},known?error.status:503);}
}

export async function servePublicMediaAsset(env, jobId, assetIndex, request) {
  try {
    return await assetResponse(env, await loadJob(env, jobId), Number(assetIndex), request);
  } catch (error) {
    const known = error instanceof MediaRuntimeError || error instanceof MediaProviderError;
    return json(
      { error: known ? error.code : 'media_asset_unavailable', message: known ? error.message : 'Media asset is unavailable.' },
      known ? error.status : 503
    );
  }
}

export const mediaRuntimeInternals={currentSources,verifiedDraft,normalizeParameters,budgetSnapshot,resultDto,credentialEnv,saveBudget,persistInlineChunks,proxyFetch,mcpSubmitMedia,pollJob,resolveHeldJob,projectUsdCap,DEFAULT_PROJECT_USD_CAP,OWNER_PROJECT_USD_CAP};
