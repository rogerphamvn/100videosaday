import {
  buildEnglishPhysicsHeader,
  buildHyperRealPhotographyLock,
  classifySourceRole,
  orderSourcesForPhysics,
  stripPackagingTextFromLock
} from './pass-e-physics.mjs';
import { buildMuseCinematographyBlock } from './muse-video-prompts.mjs';

const OPENROUTER_BASE = 'https://openrouter.ai/api/v1';
const APIMART_BASE = 'https://api.apimart.ai/v1';
const KIE_BASE = 'https://api.kie.ai/api/v1';
const KIE_UPLOAD_URL = 'https://kieai.redpandaai.co/api/file-base64-upload';
const FAL_API_BASE = 'https://api.fal.ai/v1';
const FAL_QUEUE_BASE = 'https://queue.fal.run';
const REPLICATE_BASE = 'https://api.replicate.com/v1';
const MEDIA_PROVIDERS = Object.freeze(['openrouter', 'apimart', 'kie', 'fal', 'replicate']);
const MAX_JSON_BYTES = 2_097_152;
const MAX_INLINE_RESULT_BYTES = 11_000_000;

export class MediaProviderError extends Error {
  constructor(code, message, status = 502, details) { super(message); this.name = 'MediaProviderError'; this.code = code; this.status = status; this.details = details; }
}

// Curated entries are bounded fallbacks, not claims that a provider currently offers the model.
// Only entries with adapterImplemented=true can be saved/run by the runtime.
const CURATED = Object.freeze([
  { provider:'openrouter', mediaType:'image', modelId:'openai/gpt-image-2.5-flare', name:'GPT Image 2.5 Flare', source:'verified_curated', endpoint:'images', adapterImplemented:true, referenceMode:'input_references' },
  { provider:'openrouter', mediaType:'image', modelId:'openai/gpt-image-2.5-sunburst', name:'GPT Image 2.5 Sunburst', source:'verified_curated', endpoint:'images', adapterImplemented:true, referenceMode:'input_references' },
  { provider:'openrouter', mediaType:'image', modelId:'google/gemini-nano-banana-2.1', name:'Nano Banana 2.1', source:'verified_curated', endpoint:'images', adapterImplemented:true, referenceMode:'input_references' },
  { provider:'openrouter', mediaType:'video', modelId:'bytedance/seedance-2.5', name:'Seedance 2.5', source:'verified_curated', endpoint:'videos', adapterImplemented:true, referenceMode:'first_frame', durations:{min:4,max:30}, aspectRatios:['16:9','4:3','1:1','3:4','9:16','21:9'] },
  { provider:'apimart', mediaType:'image', modelId:'gpt-image-2.6-flare', name:'GPT Image 2.6 Flare (APIMart)', description:'GPT Image 2.6 Flare token-billed (rẻ hơn Monid 20%, KIE 11%) · chữ tiếng Việt & bao bì sắc nét · 1K low $0.0198 / med $0.0348 / high $0.0421', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3','3:2','2:3','21:9'], pricing:{perImageUsd:0.0348,measuredUsd:0.0807,currency:'USD',referenceOnly:true,note:'APIMart Gold token-billed: Text $4/1M · Img In $6.40/1M · Out $24/1M (rẻ hơn Monid 20%, KIE 11%); truyền quality=medium|high để tránh reserve mức max'} },
  { provider:'apimart', mediaType:'image', modelId:'gpt-image-2.6-sunburst', name:'GPT Image 2.6 Sunburst (APIMart)', description:'Bản Sunburst chi tiết cao & đồng bộ multi-turn edit · chữ Việt sắc nét · rẻ hơn Monid 20% (~$0.0198–$0.0421/ảnh 1K)', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3','3:2','2:3','21:9'], pricing:{perImageUsd:0.0348,currency:'USD',referenceOnly:true,note:'APIMart Gold token-billed: Text $4/1M · Img In $6.40/1M · Out $24/1M (rẻ hơn Monid 20%, KIE 11%)'} },
  { provider:'apimart', mediaType:'image', modelId:'gpt-image-2.6-ext', name:'GPT Image 2.6 Ext Flat (APIMart)', description:'Giá cố định theo ảnh (hỗ trợ version flare/sunburst · tới 16 ảnh ref & quality high không phụ phí token) · 1K $0.0085 · 2K $0.030 · 4K $0.040', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3','3:2','2:3','21:9'], pricing:{perImageUsd:0.0085,perImage2kUsd:0.03,perImage4kUsd:0.04,currency:'USD',referenceOnly:true,note:'APIMart Gold flat per-image: 1K $0.0085 · 2K $0.030 · 4K $0.040 (không phụ phí quality/ref)'} },
  { provider:'apimart', mediaType:'image', modelId:'muse-image-2-ext', name:'Muse Image 2.0 Ext (APIMart)', description:'Ảnh WebP siêu rẻ hỗ trợ tới 10 ảnh ref @Image1..@Image10 (đồng bộ thẩm mỹ Muse Video 2.0 · không phụ phí ref) · 1K $0.0048 · 2K $0.0072', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3','3:2','2:3','21:9'], pricing:{perImageUsd:0.0048,perImage2kUsd:0.0072,currency:'USD',referenceOnly:true,note:'APIMart Gold flat: 1K 0.048 cr ($0.0048) · 2K 0.072 cr ($0.0072) · rẻ gấp 10× Monid GPT 2.6'} },
  { provider:'apimart', mediaType:'image', modelId:'gpt-image-2.5-flare', name:'GPT Image 2.5 Flare (APIMart)', description:'Ảnh có chữ tiếng Việt rõ, bám ảnh S0 tốt · ~$0.0085–$0.034/ảnh', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.0085,measuredUsd:0.0341,currency:'USD',referenceOnly:true,note:'Catalog $0.0085 · đo thật 9:16 + 3 ref S0 = $0.0341'} },
  { provider:'apimart', mediaType:'image', modelId:'gpt-image-2.5-flare-ext', name:'GPT Image 2.5 Flare Ext (APIMart)', description:'Bản mở rộng hỗ trợ tối đa 16 ảnh ref, lên tới 4K · ~$0.0085/ảnh', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.0085,currency:'USD',referenceOnly:true} },
  { provider:'apimart', mediaType:'image', modelId:'gemini-nano-banana-3', name:'Nano Banana 3 (APIMart)', description:'Ảnh sản phẩm thật, ánh sáng tự nhiên · ~$0.012–$0.043/ảnh', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.012,measuredUsd:0.043,currency:'USD',referenceOnly:true,note:'Catalog $0.012 · đo thật 9:16 + 7 ref S0 = $0.043'} },
  { provider:'apimart', mediaType:'image', modelId:'qwen-image-3.0', name:'Qwen Image 3.0 (APIMart)', description:'Tạo ảnh nhanh · ~$0.0206/ảnh', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.0206,currency:'USD',referenceOnly:true} },
  { provider:'apimart', mediaType:'image', modelId:'minimax-h3-image', name:'MiniMax H3 Image (APIMart)', description:'Hỗ trợ tới 16 ảnh ref S0, xuất gốc tới 4K · ~$0.0189/ảnh 1K–2K (Gold)', source:'verified_curated', endpoint:'images/generations', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.0189,currency:'USD',referenceOnly:true,note:'1K–2K ~0.1891 Credits ($0.0189) · 4K ~0.628 Credits ($0.0628) · Gold tier'} },
  { provider:'apimart', mediaType:'video', modelId:'kling-v4.5-preview', name:'Kling 4.5 Preview (APIMart)', description:'Bản mới nhất · chuyển động mượt, giữ vật thể sắc nét', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:3,max:15}, aspectRatios:['9:16','16:9','1:1'] },
  { provider:'apimart', mediaType:'video', modelId:'MiniMax-H3', name:'MiniMax H3 (APIMart)', description:'Omni-modal + âm thanh stereo native (4–15s) · 768P ~$0.0571/s · 2K ~$0.0914/s (Save 42%)', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:4,max:15}, aspectRatios:['9:16','16:9','1:1','3:4','4:3'], pricing:{perSecondUsd:0.0914,perSecond768pUsd:0.0571,currency:'USD',referenceOnly:true,note:'APIMart 2K: 0.9144 Credits ($0.0914/s) · 768P: 0.5712 Credits ($0.0571/s) · Save 42%'} },
  { provider:'apimart', mediaType:'video', modelId:'MiniMax-H3-Max', name:'MiniMax H3 Max (APIMart)', description:'Đa phương thức 480P–1080P (5–15s, không 2K) · 0.5712 Credits (~$0.0571/s · Save 28%)', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:5,max:15}, aspectRatios:['9:16','16:9','1:1','3:4','4:3'], pricing:{perSecondUsd:0.0571,currency:'USD',referenceOnly:true,note:'APIMart 768P: 0.5712 Credits ($0.0571/s) · Save 28%'} },
  { provider:'apimart', mediaType:'video', modelId:'MiniMax-Hailuo-2.3-Fast', name:'MiniMax Hailuo 2.3 Fast (APIMart)', description:'Video I2V tốc độ cao, tiết kiệm · 0.248 Credits (~$0.0248/s · Save 22%, tối đa 10s/clip)', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:4,max:10}, aspectRatios:['9:16','16:9','1:1'], pricing:{perSecondUsd:0.0248,currency:'USD',referenceOnly:true,note:'APIMart 0.248 Credits ($0.0248/s) · Save 22% · tối đa 10s/clip'} },
  { provider:'apimart', mediaType:'video', modelId:'seedance-2.5', name:'Seedance 2.5 (APIMart)', description:'Video quảng cáo chất lượng cao · ~$0.0576/s', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:4,max:30}, aspectRatios:['9:16','16:9','1:1','3:4','4:3','21:9'], pricing:{perSecondUsd:0.0576,currency:'USD',referenceOnly:true} },
  { provider:'apimart', mediaType:'video', modelId:'seedance-2-5-flash', name:'Seedance 2.5 Flash (APIMart)', description:'Video chạy thử nhanh, tiết kiệm · ~$0.0384/s', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:4,max:30}, aspectRatios:['9:16','16:9','1:1','3:4','4:3','21:9'], pricing:{perSecondUsd:0.0384,currency:'USD',referenceOnly:true} },
  { provider:'apimart', mediaType:'video', modelId:'kling-v4', name:'Kling 4.0 (APIMart)', description:'Chuyển động tự nhiên, ổn định · ~$0.084/s', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:3,max:15}, aspectRatios:['9:16','16:9','1:1'], pricing:{perSecondUsd:0.084,currency:'USD',referenceOnly:true} },
  { provider:'apimart', mediaType:'video', modelId:'gemini-omni-1.2-flash', name:'Omni Flash 1.2 (APIMart)', description:'Video 720p test nhanh (3–15s) · đo thật 15s + 3 ref S0 = $0.8426 ($0.0562/s)', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:3,max:15}, aspectRatios:['9:16','16:9'], pricing:{perSecondUsd:0.02,measured15sUsd:0.8426,currency:'USD',referenceOnly:true,note:'Catalog $0.02/s · đo thật 15s 720p + 3 ref S0 = $0.8426 ($0.0562/s)'} },
  { provider:'apimart', mediaType:'video', modelId:'muse-video-2-ext', name:'Muse Video 2.0 Ext (APIMart)', description:'Video 720p siêu tiết kiệm (4–30s · tối đa 10 ảnh ref @Image1..@Image10 · âm thanh đồng bộ) · ~$0.012/s', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:4,max:30}, aspectRatios:['9:16','16:9','1:1','21:9'], pricing:{perSecondUsd:0.012,currency:'USD',referenceOnly:true,note:'APIMart Muse Video 2.0 Ext 720p ~$0.012/s · tối đa 10 ảnh ref @Image1..@Image10 · tự hoàn tiền nếu job lỗi'} },
  { provider:'apimart', mediaType:'video', modelId:'happywan-prime', name:'HappyWan Prime (APIMart)', description:'Bản Prime cao cấp · chuyển động mượt, ánh sáng điện ảnh & giữ sản phẩm tốt · đo thật ~$0.1286/s', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:4,max:15}, aspectRatios:['9:16','16:9','1:1'], pricing:{perSecondUsd:0.1286,measured10sUsd:1.2857,currency:'USD',referenceOnly:true,note:'Đo thật 10s 720P trên hệ thống = $1.2857'} },
  { provider:'apimart', mediaType:'video', modelId:'happywan', name:'HappyWan (APIMart)', description:'Phong cách sáng tạo đa dạng · ~$0.0429/s', source:'verified_curated', endpoint:'videos/generations', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:4,max:15}, aspectRatios:['9:16','16:9','1:1'], pricing:{perSecondUsd:0.0429,currency:'USD',referenceOnly:true} },
  { provider:'kie', mediaType:'image', modelId:'nano-banana-3', name:'Nano Banana 3 (KIE)', description:'Ảnh sản phẩm thật · ~$0.02/ảnh (80 credit miễn phí)', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'image_input', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.02,currency:'USD',referenceOnly:true} },
  { provider:'kie', mediaType:'image', modelId:'qwen3/text-to-image', name:'Qwen Image 3.0 (KIE)', description:'Rẻ nhất cho ảnh số lượng lớn · ~$0.0025/ảnh', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'image_input', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.0025,currency:'USD',referenceOnly:true} },
  { provider:'kie', mediaType:'image', modelId:'gpt-image-2-5-flare-text-to-image', name:'GPT Image 2.5 (KIE)', description:'Dự phòng GPT Image có chữ Việt · ~$0.03/ảnh', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'image_input', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.03,currency:'USD',referenceOnly:true} },
  { provider:'kie', mediaType:'image', modelId:'minimax-h3/image-edit', name:'MiniMax H3 Image (KIE)', description:'Tối đa 16 ảnh ref S0, xuất gốc tới 4K · ~$0.009/ảnh 1K–2K · ~$0.0275/ảnh 4K', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'image_urls', aspectRatios:['9:16','1:1','4:5','16:9','3:4','4:3'], pricing:{perImageUsd:0.009,perImage4kUsd:0.0275,currency:'USD',referenceOnly:true,note:'KIE ≤4.5MP (1K–2K) = 1.8 cr ($0.009) · ≤20MP (4K) = 5.5 cr ($0.0275) · rẻ hơn APIMart ~52%'} },
  { provider:'kie', mediaType:'video', modelId:'minimax-h3/reference-to-video', name:'MiniMax H3 (Hailuo-03) (KIE)', description:'Omni-modal + âm thanh stereo native + 5 ref S0 miễn phí (4–15s) · 768P ~$0.04/s · 2K ~$0.065/s', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'reference_image_urls', durationType:'number', durations:{min:4,max:15}, aspectRatios:['9:16','16:9','1:1','3:4','4:3'], pricing:{perSecondUsd:0.04,perSecond2kUsd:0.065,currency:'USD',referenceOnly:true,note:'KIE 768P = 8 cr ($0.04/s) · 2K = 13 cr ($0.065/s) · 5 ảnh ref S0 miễn phí · rẻ hơn APIMart ~30%'} },
  { provider:'kie', mediaType:'video', modelId:'kling-4.0/reference-to-video', name:'Kling 4.0 Reference (KIE)', description:'Rẻ nhất cho Kling 4.0 · ~$0.0425/s', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'reference_image_urls', durationType:'number', durations:{min:3,max:15}, aspectRatios:['9:16','16:9','1:1'], pricing:{perSecondUsd:0.0425,currency:'USD',referenceOnly:true} },
  { provider:'kie', mediaType:'video', modelId:'google/gemini-omni-flash-1-2', name:'Omni Flash 1.2 (KIE)', description:'Siêu rẻ, test góc hook · ~$0.02/s', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'reference_image_urls', durationType:'number', durations:{min:3,max:15}, aspectRatios:['9:16','16:9'], pricing:{perSecondUsd:0.02,currency:'USD',referenceOnly:true} },
  { provider:'kie', mediaType:'video', modelId:'bytedance/seedance-2-5-flash', name:'Seedance 2.5 Flash (KIE)', description:'Dự phòng Seedance Flash · ~$0.0575/s', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'reference_image_urls', durationType:'number', durations:{min:4,max:30}, aspectRatios:['9:16','16:9','1:1','3:4','4:3','21:9'], pricing:{perSecondUsd:0.0575,currency:'USD',referenceOnly:true} },
  { provider:'kie', mediaType:'video', modelId:'bytedance/seedance-2-5', name:'Seedance 2.5 (KIE)', description:'Dự phòng Seedance chất lượng cao · ~$0.085/s', source:'verified_curated', endpoint:'jobs/createTask', adapterImplemented:true, referenceMode:'reference_image_urls', durationType:'number', durations:{min:4,max:30}, aspectRatios:['9:16','16:9','1:1','3:4','4:3','21:9'], pricing:{perSecondUsd:0.085,currency:'USD',referenceOnly:true} },
  { provider:'fal', mediaType:'image', modelId:'openai/gpt-image-2.5/flare/edit', name:'GPT Image 2.5 Flare Edit', source:'verified_curated', adapterImplemented:true, referenceMode:'image_urls' },
  { provider:'fal', mediaType:'image', modelId:'openai/gpt-image-2.5/sunburst/edit', name:'GPT Image 2.5 Sunburst Edit', source:'verified_curated', adapterImplemented:true, referenceMode:'image_urls' },
  { provider:'fal', mediaType:'image', modelId:'google/nano-banana-2.1/edit', name:'Nano Banana 2.1 Edit', source:'verified_curated', adapterImplemented:true, referenceMode:'image_urls' },
  { provider:'fal', mediaType:'video', modelId:'google/gemini-omni-flash/v1.1/image-to-video', name:'Gemini Omni Flash 1.1 Image to Video', source:'verified_curated', adapterImplemented:true, referenceMode:'image_url', durationType:'number', durations:{min:3,max:30}, aspectRatios:['16:9','9:16'] },
  { provider:'fal', mediaType:'video', modelId:'google/gemini-omni-flash/v1.1/reference-to-video', name:'Gemini Omni Flash 1.1 Reference to Video', source:'verified_curated', adapterImplemented:true, referenceMode:'image_urls', durationType:'number', durations:{min:3,max:30}, aspectRatios:['16:9','9:16'] },
  { provider:'fal', mediaType:'video', modelId:'google/gemini-omni-flash/v1.1/text-to-video', name:'Gemini Omni Flash 1.1 Text to Video', source:'verified_curated', adapterImplemented:false, referenceMode:'none', blockedReason:'product_reference_not_supported' },
  { provider:'fal', mediaType:'video', modelId:'bytedance/seedance-2.5/image-to-video', name:'Seedance 2.5 Image to Video', source:'verified_curated', adapterImplemented:true, referenceMode:'image_url', durationType:'string', durations:{min:4,max:30}, aspectRatios:['auto'] },
  { provider:'fal', mediaType:'video', modelId:'bytedance/seedance-2.5/reference-to-video', name:'Seedance 2.5 Reference to Video', source:'verified_curated', adapterImplemented:true, referenceMode:'image_urls', durationType:'string', durations:{min:4,max:30}, aspectRatios:['16:9','4:3','1:1','3:4','9:16','21:9'] },
  { provider:'replicate', mediaType:'image', modelId:'openai/gpt-image-2.5-flare', name:'GPT Image 2.5 Flare', source:'curated_unverified_availability', adapterImplemented:false, referenceMode:'unknown', blockedReason:'provider_schema_not_verified' },
  { provider:'replicate', mediaType:'image', modelId:'google/nano-banana-2.1', name:'Nano Banana 2.1', source:'curated_unverified_availability', adapterImplemented:false, referenceMode:'unknown', blockedReason:'provider_schema_not_verified' },
  { provider:'replicate', mediaType:'video', modelId:'google/gemini-omni-flash-1.1', name:'Gemini Omni Flash 1.1', source:'curated_unverified_availability', adapterImplemented:false, referenceMode:'unknown', blockedReason:'provider_schema_not_verified' },
  { provider:'replicate', mediaType:'video', modelId:'bytedance/seedance-2.5', name:'Seedance 2.5', source:'curated_unverified_availability', adapterImplemented:false, referenceMode:'unknown', blockedReason:'provider_schema_not_verified' }
]);

function requiredKey(env, provider) {
  const binding = {openrouter:'OPENROUTER_API_KEY',apimart:'APIMART_API_KEY',kie:'KIE_API_KEY',fal:'FAL_KEY',replicate:'REPLICATE_API_TOKEN'}[provider];
  const value = typeof env?.[binding] === 'string' ? env[binding].trim() : '';
  if (value.length < 16) throw new MediaProviderError('media_provider_not_configured', `${provider} credential is not configured.`, 503, {provider});
  return value;
}
function authHeaders(provider, env) { const key=requiredKey(env,provider); return {Authorization:`${provider==='fal'?'Key':'Bearer'} ${key}`}; }
async function readJson(response, maximum=MAX_JSON_BYTES) {
  const declared=Number(response.headers.get('Content-Length')||0);
  if (declared>maximum) throw new MediaProviderError('media_provider_response_too_large','Provider response exceeded the allowed size.',502);
  const reader=response.body?.getReader(); if(!reader) throw new MediaProviderError('media_provider_invalid_response','Provider response body is missing.',502);
  const chunks=[]; let total=0;
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maximum){try{await reader.cancel();}catch{}throw new MediaProviderError('media_provider_response_too_large','Provider response exceeded the allowed size.',502);}chunks.push(value);}
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new MediaProviderError('media_provider_invalid_response','Provider returned invalid JSON.',502);}
}
async function providerFetch(url,init,options={}) {
  const controller=new AbortController(); const timeout=setTimeout(()=>controller.abort(),options.timeoutMs||20_000);
  try{const response=await (options.fetchImpl||fetch)(url,{...init,signal:controller.signal,redirect:'manual'});if(response.status>=300&&response.status<400)throw new MediaProviderError('media_provider_redirect_rejected','Provider redirects are not followed.',502);return response;}catch(error){if(error instanceof MediaProviderError)throw error;if(error?.name==='AbortError')throw new MediaProviderError('media_provider_timeout','Provider request timed out; paid requests are never replayed automatically.',504);throw new MediaProviderError('media_provider_unreachable','Provider could not be reached.',502);}finally{clearTimeout(timeout);}
}
function adapterFor(provider,mediaType,modelId){return CURATED.find(x=>x.provider===provider&&x.mediaType===mediaType&&x.modelId===modelId)||null;}
function cleanModel(model){const adapter=adapterFor(model.provider,model.mediaType,model.modelId);return {provider:model.provider,mediaType:model.mediaType,modelId:model.modelId,name:model.name||model.modelId,description:typeof model.description==='string'?model.description.slice(0,500):null,source:model.source,status:model.status||'active',adapterImplemented:adapter?.adapterImplemented===true,referenceMode:adapter?.referenceMode||'unknown',blockedReason:adapter?.blockedReason||(adapter?'adapter_not_implemented':'provider_schema_not_verified'),supportedParameters:model.supportedParameters||null,aspectRatios:model.aspectRatios||adapter?.aspectRatios||null,durations:model.durations||adapter?.durations||null,pricing:model.pricing||null};}
function curated(provider,mediaType){return CURATED.filter(x=>x.provider===provider&&x.mediaType===mediaType).map(cleanModel);}
function uniqueModels(models){const seen=new Set();return models.filter(x=>x.modelId&&!seen.has(x.modelId)&&seen.add(x.modelId));}
async function openRouterCatalog(mediaType,env,options){
  const response=await providerFetch(`${OPENROUTER_BASE}/${mediaType==='image'?'images':'videos'}/models`,{headers:{...authHeaders('openrouter',env),Accept:'application/json'}},options);
  if(!response.ok)throw new MediaProviderError('media_catalog_unavailable',`OpenRouter catalog returned HTTP ${response.status}.`,response.status===401?401:502);
  const payload=await readJson(response);
  return uniqueModels((Array.isArray(payload?.data)?payload.data:[]).map(item=>{
    const videoParameters=mediaType==='video'?{
      duration:{type:'enum',values:Array.isArray(item.supported_durations)?item.supported_durations:[]},
      resolution:{type:'enum',values:Array.isArray(item.supported_resolutions)?item.supported_resolutions:[]},
      aspect_ratio:{type:'enum',values:Array.isArray(item.supported_aspect_ratios)?item.supported_aspect_ratios:[]}
    }:null;
    return cleanModel({
      provider:'openrouter',mediaType,modelId:item.id,name:item.name,description:item.description,
      source:'live_provider_catalog',supportedParameters:mediaType==='image'?(item.supported_parameters||null):videoParameters,
      pricing:mediaType==='image'?(item.pricing||null):(item.pricing_skus||null),
      aspectRatios:mediaType==='image'?(item.supported_parameters?.aspect_ratio?.values||null):(item.supported_aspect_ratios||null),
      durations:mediaType==='image'?(item.supported_parameters?.duration?.values||null):(item.supported_durations||null)
    });
  }));
}
async function falCatalog(mediaType,env,options){const categories=mediaType==='image'?['image-to-image','text-to-image']:['image-to-video','text-to-video'];const out=[];for(const category of categories){const url=new URL(`${FAL_API_BASE}/models`);url.searchParams.set('category',category);url.searchParams.set('status','active');url.searchParams.set('limit','50');const response=await providerFetch(url.toString(),{headers:{...authHeaders('fal',env),Accept:'application/json'}},options);if(!response.ok)throw new MediaProviderError('media_catalog_unavailable',`fal catalog returned HTTP ${response.status}.`,response.status===401?401:502);const payload=await readJson(response);for(const item of Array.isArray(payload?.models)?payload.models:[])out.push(cleanModel({provider:'fal',mediaType,modelId:item.endpoint_id,name:item.metadata?.display_name,description:item.metadata?.description,source:'live_provider_catalog',status:item.metadata?.status||'active'}));}return uniqueModels(out);}
async function replicateCatalog(mediaType,env,options){const url=new URL(`${REPLICATE_BASE}/search`);url.searchParams.set('query',mediaType==='image'?'image generation edit reference':'video generation image reference');const response=await providerFetch(url.toString(),{headers:{...authHeaders('replicate',env),Accept:'application/json'}},options);if(!response.ok)throw new MediaProviderError('media_catalog_unavailable',`Replicate catalog returned HTTP ${response.status}.`,response.status===401?401:502);const payload=await readJson(response);const list=Array.isArray(payload?.models)?payload.models:Array.isArray(payload?.results)?payload.results.filter(x=>x.type==='model'||x.owner):[];return uniqueModels(list.map(item=>cleanModel({provider:'replicate',mediaType,modelId:item.owner&&item.name?`${item.owner}/${item.name}`:item.slug,name:item.name,description:item.description||item.metadata?.generated_description,source:'live_provider_catalog'})));}
async function apimartCatalog(mediaType,env,options){
  const response=await providerFetch(`${APIMART_BASE}/models`,{headers:{...authHeaders('apimart',env),Accept:'application/json'}},options);
  if(!response.ok)throw new MediaProviderError('media_catalog_unavailable',`APIMart catalog returned HTTP ${response.status}.`,response.status===401||response.status===403?401:502);
  const payload=await readJson(response);
  const rawList=Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.models)?payload.models:[];
  const liveIds=new Set(rawList.map(item=>String(item?.id||item?.model||item?.slug||'').trim()).filter(Boolean));
  const verified=curated('apimart',mediaType).map(item=>liveIds.has(item.modelId)?{...item,source:'live_provider_catalog'}:item);
  const extras=rawList.map(item=>{
    const id=String(item?.id||item?.model||item?.slug||'').trim();
    if(!id||verified.some(x=>x.modelId===id))return null;
    const typeHint=String(item?.type||item?.modality||item?.category||'').toLowerCase();
    const isImage=typeHint.includes('image')||/(image|banana|flux|midjourney|imagen|qwen)/i.test(id);
    const isVideo=(typeHint.includes('video')||/(seedance|kling|omni|wan|sora|veo|runway|luma|minimax|hailuo|muse)/i.test(id))&&!/(?:-image|image-edit|text-to-image)/i.test(id);
    if(mediaType==='video'&&!isVideo)return null;
    if(mediaType==='image'&&(!isImage||isVideo))return null;
    return cleanModel({provider:'apimart',mediaType,modelId:id,name:item?.name||id,description:item?.description||null,source:'live_provider_catalog'});
  }).filter(Boolean);
  return uniqueModels([...verified,...extras]);
}
async function kieCatalog(mediaType,env,options){
  const response=await providerFetch(`${KIE_BASE}/chat/credit`,{headers:{...authHeaders('kie',env),Accept:'application/json'}},options);
  if(!response.ok)throw new MediaProviderError('media_catalog_unavailable',`KIE credit check returned HTTP ${response.status}.`,response.status===401||response.status===403?401:502);
  const payload=await readJson(response);
  if(payload?.code!=null&&Number(payload.code)!==200)throw new MediaProviderError('media_catalog_unavailable',`KIE rejected key check (code ${payload.code}).`,Number(payload.code)===401||Number(payload.code)===403?401:502);
  const credits=typeof payload?.data==='number'?payload.data:typeof payload?.credits==='number'?payload.credits:null;
  return curated('kie',mediaType).map(item=>({...item,source:'live_provider_catalog',...(credits!=null?{providerCredits:credits}:{})}));
}
export async function checkMediaProviderKey(provider,env,options={}){
  if(provider==='apimart'){
    const response=await providerFetch(`${APIMART_BASE}/models`,{headers:{...authHeaders('apimart',env),Accept:'application/json'}},options);
    if(!response.ok)return {ok:false,provider,status:[401,403].includes(response.status)?'key_rejected':'provider_unavailable',httpStatus:response.status};
    const payload=await readJson(response);
    const count=Array.isArray(payload?.data)?payload.data.length:Array.isArray(payload?.models)?payload.models.length:0;
    return {ok:true,provider,status:'verified',modelsCount:count};
  }
  if(provider==='kie'){
    const response=await providerFetch(`${KIE_BASE}/chat/credit`,{headers:{...authHeaders('kie',env),Accept:'application/json'}},options);
    if(!response.ok)return {ok:false,provider,status:[401,403].includes(response.status)?'key_rejected':'provider_unavailable',httpStatus:response.status};
    const payload=await readJson(response);
    if(payload?.code!=null&&Number(payload.code)!==200)return {ok:false,provider,status:[401,403].includes(Number(payload.code))?'key_rejected':'provider_unavailable',providerCode:Number(payload.code)};
    const credits=typeof payload?.data==='number'?payload.data:typeof payload?.credits==='number'?payload.credits:null;
    return {ok:true,provider,status:'verified',credits};
  }
  throw new MediaProviderError('media_provider_invalid','Unsupported key check provider.',400);
}
export function getCuratedMediaModels() { return CURATED; }
export async function discoverMediaModels(provider,mediaType,env,options={}){if(!MEDIA_PROVIDERS.includes(provider)||!['image','video'].includes(mediaType))throw new MediaProviderError('media_catalog_query_invalid','Provider and mediaType are required.',400);try{const models=provider==='openrouter'?await openRouterCatalog(mediaType,env,options):provider==='apimart'?await apimartCatalog(mediaType,env,options):provider==='kie'?await kieCatalog(mediaType,env,options):provider==='fal'?await falCatalog(mediaType,env,options):await replicateCatalog(mediaType,env,options);return {provider,mediaType,source:'live_provider_catalog',fallbackUsed:false,models:uniqueModels([...models,...curated(provider,mediaType).filter(x=>!models.some(y=>y.modelId===x.modelId))])};}catch(error){const fallback=curated(provider,mediaType);if(!fallback.length||options.allowFallback===false)throw error;return {provider,mediaType,source:'curated_fallback',fallbackUsed:true,warning:error.code||'media_catalog_unavailable',models:fallback};}}
export async function estimateFalCost(modelId,env,options={}){const response=await providerFetch(`${FAL_API_BASE}/models/pricing/estimate`,{method:'POST',headers:{...authHeaders('fal',env),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({estimate_type:'historical_api_price',endpoints:{[modelId]:{call_quantity:1}}})},options);if(!response.ok)throw new MediaProviderError('media_quote_unavailable',`fal estimate returned HTTP ${response.status}.`,502);const payload=await readJson(response);const raw=payload?.total_cost;if(typeof raw!=='number'||!Number.isFinite(raw)||raw<0||payload.currency!=='USD')throw new MediaProviderError('media_quote_invalid','fal estimate response is invalid.',502);return {estimatedUsd:raw,source:'provider_historical_estimate',hardProviderCap:false};}

const lines=(label,value)=>{if(value==null||(Array.isArray(value)&&!value.length))return [];return [`${label}: ${Array.isArray(value)?value.join('; '):value}`];};
export function compileCanonicalPrompt(promptPair, sources = [], physics = null){
  const m=promptPair.megaPrompt,n=promptPair.negativePrompt,c=m.creative;
  const promptText = m.mediaType === 'image' ? (c.scene || '') : (c.shots || []).map((s) => s.visual || '').join(' ');
  const resolvedPhysics = physics || orderSourcesForPhysics(sources, {
    promptText,
    productLock: m.productLock,
    referenceSlotMeta: m.productLock?.referenceSlotMeta || []
  });
  const ordered = resolvedPhysics.ordered;
  const slotMetaMap = resolvedPhysics.slotMetaMap;
  const p=[];

  // 1. Highest-salience English Physical Anatomy Lock at the VERY TOP (Pass E++)
  const effectiveLock = resolvedPhysics.hasPackagingRef ? m.productLock : stripPackagingTextFromLock(m.productLock);
  const headerLines = buildEnglishPhysicsHeader({
    productLock: effectiveLock,
    orderedSources: ordered,
    slotMetaMap,
    contactScene: resolvedPhysics.contactScene,
    singleSided: resolvedPhysics.singleSided,
    hasPackagingRef: resolvedPhysics.hasPackagingRef
  });
  if (headerLines.length) p.push(...headerLines);

  // 2. Explicit Per-Slot S0 Reference Map (with BACK FACE vs FRONT BRISTLE vs PACKAGING role labeling)
  if(Array.isArray(ordered)&&ordered.length){
    p.push(`STRICT PRODUCT REFERENCE MAP (${ordered.length} real S0 photos — follow exact side roles below):`);
    ordered.forEach((s,i)=>{
      const roleInfo=classifySourceRole(s, slotMetaMap);
      p.push(`- Reference <Picture ${i+1}> (图${i+1} / Image ${i+1}) [${roleInfo.code}]: ${s.filename||`s0_${i+1}`} — ${roleInfo.label}.`);
    });
  }

  // 3. Scene / Shot prompt right near the top for maximum model attention
  if(m.mediaType==='image'){
    p.push(...lines('SCENE',c.scene),...lines('Composition',c.composition),...lines('Camera',c.camera),...lines('Subject action',c.subjectAction),...lines('Supporting props',c.supportingProps));
    for(const o of c.textOverlays||[])p.push(`Text overlay (${o.placement}): ${o.exactText}`);
  }else{
    p.push(...lines('Duration seconds',c.durationS),...lines('FPS',c.fps),...lines('Continuity rules',c.continuityRules),...lines('Audio policy',JSON.stringify(c.audioPolicy)));
    for(const s of c.shots)p.push(`SHOT ${s.shotId} ${s.startS}-${s.endS}s | visual: ${s.visual} | camera: ${s.camera} | action: ${s.action} | continuity: ${s.continuity.join('; ')} | audio: ${(s.audio||[]).map(a=>`${a.type}:${a.description}`).join('; ')} | overlays: ${(s.textOverlays||[]).map(o=>o.exactText).join('; ')}`);
  }

  p.push(
    ...lines('Product identity',effectiveLock.identity),
    ...lines('Exact geometry',effectiveLock.geometry),
    ...lines('Materials',effectiveLock.materials),
    ...lines('Distinctive features',effectiveLock.distinctiveFeatures),
    ...(resolvedPhysics.hasPackagingRef ? lines('Packaging lock',effectiveLock.packaging) : ['Packaging lock: NO PACKAGING BOX IN THIS SCENE — do not show or invent any retail box or carton']),
    ...lines('Logo lock',effectiveLock.logo),
    ...lines('Exact visible text',effectiveLock.exactText)
  );
  if(m.productLock.useOrientation&&typeof m.productLock.useOrientation==='object'){
    const u=m.productLock.useOrientation;
    p.push(
      'FUNCTIONAL ORIENTATION & ANATOMY LOCK (PASS E — HARD CONSTRAINT):',
      ...lines('Contact face touching target',u.contactFace||u.contact_face),
      ...lines('Opposite/back face (MUST NOT duplicate working face)',u.oppositeFace||u.opposite_face),
      ...lines('What camera MUST see',u.cameraSees||u.camera_sees),
      ...lines('Hand grip & pose',u.grip),
      ...lines('HARD FAIL CONDITION (STRICTLY FORBIDDEN)',u.failCondition||u.fail_condition)
    );
  }
  p.push(...lines('Creative direction',m.taste.direction),...lines('Mood',m.taste.mood),...lines('Palette',m.taste.palette),...lines('Lighting',m.taste.lighting),...lines('Photography',m.taste.photography),...lines('Anti-generic rules',m.taste.antiGenericRules));

  // 4. Muse Video Prompts Cinematography & Anti-Plastic Realism Grammar (MIT awesome-muse-prompts)
  // Applied automatically for all videos (and images requesting museStyle) AFTER Pass E++ Physical Lock.
  const museBlock = (m.mediaType === 'video' || m.museStyle || c.museStyle)
    ? buildMuseCinematographyBlock({
        mediaType: m.mediaType,
        promptText: `${promptText} ${m.taste?.direction || ''} ${m.taste?.mood || ''}`,
        museStyleSlug: m.museStyle || c.museStyle || '',
        angleId: m.angleId || c.angleId || '',
        templateId: m.templateId || c.templateId || '',
        ratio: m.output?.aspectRatio || '9:16',
        durationS: Number(c.durationS || 15)
      })
    : null;
  if (museBlock) {
    p.push(...museBlock.lines);
  }

  // 4.5. Taste v4 Sony Cinema Color Science (BURANO 8.6K ARRI PL / VENICE 2 X-OCN / FX5 Open Gate), Dry Matte Skin & Anti-AI Framing Lock
  const hyperReal = buildHyperRealPhotographyLock({
    promptText: `${promptText} ${m.taste?.direction || ''} ${m.taste?.photography || ''}`,
    mediaType: m.mediaType,
    modelId: m.output?.modelId || 'gpt-image-2.6-flare',
    cinemaProfile: m.taste?.cinemaProfile || c.cinemaProfile || ''
  });
  p.push(...hyperReal.lines);

  p.push(...lines('Output aspect ratio',m.output.aspectRatio),...lines('Output dimensions',`${m.output.widthPx}x${m.output.heightPx}`),...lines('Color space',m.output.colorSpace));
  const exclusions=(n.constraints||[]).map(x=>`${x.severity.toUpperCase()} [${x.category}] ${x.instruction}`);
  if (museBlock?.antiPlasticNegatives?.length) {
    exclusions.push(`CRITICAL [muse_anti_plastic] ${museBlock.antiPlasticNegatives.join(', ')}`);
  }
  if (hyperReal.negativeConstraints.length) {
    exclusions.push(...hyperReal.negativeConstraints);
  }
  if(exclusions.length)p.push(`NEGATIVE CONSTRAINTS:\n${exclusions.join('\n')}`);
  return p.join('\n');
}
function probeDataUrlDimensions(dataUrl) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)/u.exec(String(dataUrl || ''));
  if (!m) return null;
  const kind = m[1], b64 = m[2].slice(0, 65536);
  const pad = b64.length % 4;
  const safe = pad ? b64.slice(0, b64.length - pad) : b64;
  let bin; try { bin = atob(safe); } catch { return null; }
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  if (kind === 'png' && b.length >= 24 && b[0] === 0x89 && b[1] === 0x50) {
    return { w: (b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0, h: (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0 };
  }
  if (kind === 'jpeg' && b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) break;
      const marker = b[i + 1];
      if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
      }
      const len = (b[i + 2] << 8) | b[i + 3];
      if (len < 2) break;
      i += 2 + len;
    }
  }
  if (kind === 'webp' && b.length >= 30 && b[0] === 0x52 && b[8] === 0x57) {
    const tag = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (tag === 'VP8X' && b.length >= 30) return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (tag === 'VP8L' && b.length >= 25) { const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >> 14) & 0x3fff) }; }
    if (tag === 'VP8 ' && b.length >= 30) return { w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff };
  }
  return null;
}
function filterMiniMaxAspectRatios(urls) {
  const valid = urls.filter((u) => {
    const dim = probeDataUrlDimensions(u);
    if (!dim || !dim.w || !dim.h) return true;
    const ar = dim.w / dim.h;
    return ar >= 0.41 && ar <= 2.49;
  });
  return valid.length ? valid : urls;
}
function compileCompactPrompt(promptPair, sources = [], maxChars = 1850) {
  const m = promptPair.megaPrompt, n = promptPair.negativePrompt, c = m.creative;
  const parts = [];
  if (Array.isArray(sources) && sources.length) {
    const labelOf = (s) => {
      if (s?.refRole === 'pose_reference') return 'ORIGINAL_POSE_COMPOSITION_REF_COPY_1TO1';
      if (s?.refRole === 'character_reference') return 'HERO_CHARACTER_OUTFIT_ROOM_LOCK';
      if (s?.refRole === 'approved_first_frame') return 'APPROVED_FRAME_0';
      return s?.kind === 'packaging' ? 'S0_BOX' : 'S0_PRODUCT';
    };
    parts.push(`REFS: ${sources.map((s, i) => `<Picture ${i + 1}>(${labelOf(s)})`).join(', ')}.`);
  }
  if (m.mediaType === 'image') {
    if (c.scene) parts.push(c.scene);
  } else {
    for (const s of c.shots || []) parts.push(`${s.startS}-${s.endS}s: ${s.visual}`);
  }
  const u = m.productLock?.useOrientation;
  if (u && typeof u === 'object') {
    const oBits = [
      u.contactFace || u.contact_face ? `CONTACT: ${u.contactFace || u.contact_face}` : '',
      u.oppositeFace || u.opposite_face ? `BACK: ${u.oppositeFace || u.opposite_face}` : '',
      u.cameraSees || u.camera_sees ? `ANGLE: ${u.cameraSees || u.camera_sees}` : '',
      u.failCondition || u.fail_condition ? `FORBIDDEN: ${u.failCondition || u.fail_condition}` : ''
    ].filter(Boolean);
    if (oBits.length) parts.push(oBits.join(' | '));
  }
  const geo = Array.isArray(m.productLock?.geometry) ? m.productLock.geometry.slice(0, 2).join('; ') : '';
  if (geo) parts.push(`LOCK: ${geo}`);
  const negs = (n?.constraints || []).slice(0, 4).map((x) => x.instruction).filter(Boolean).join('; ');
  if (negs) parts.push(`AVOID: ${negs}`);
  const joined = parts.join('\n');
  return joined.length <= maxChars ? joined : `${joined.slice(0, maxChars - 1).trimEnd()}…`;
}
function compileMuseDetailedPrompt(promptPair, sources = [], physics = null, maxChars = 4400) {
  const m = promptPair.megaPrompt, n = promptPair.negativePrompt, c = m.creative;
  const resolvedPhysics = physics || orderSourcesForPhysics(sources, {
    promptText: (c.shots || []).map((s) => s.visual || '').join(' '),
    productLock: m.productLock,
    referenceSlotMeta: m.productLock?.referenceSlotMeta || []
  });
  const effectiveLock = resolvedPhysics.hasPackagingRef ? m.productLock : stripPackagingTextFromLock(m.productLock);
  const slotMetaMap = resolvedPhysics.slotMetaMap;
  const parts = [];

  // 1. Explicit @Image1..@Image10 role-bound reference header (Muse Video 2.0 Ext native syntax)
  if (Array.isArray(sources) && sources.length) {
    const tagMap = sources.slice(0, 10).map((s, i) => {
      const role = classifySourceRole(s, slotMetaMap);
      const shortRole = s?.refRole === 'approved_first_frame'
        ? 'APPROVED_FIRST_FRAME_LOCK'
        : s?.refRole === 'character_reference'
          ? 'HERO_CHARACTER_LOCK'
          : s?.refRole === 'pose_reference'
            ? 'POSE_LOCK'
            : (s?.kind === 'packaging' || role.code === 'PACKAGING_BOX' ? 'S0_PACKAGING' : 'S0_PRODUCT');
      return `@Image${i + 1}=${shortRole}(${role.code})`;
    }).join(', ');
    parts.push(`IMAGE REFERENCES (${tagMap}): Start cleanly from @Image1. SINGLE UNBROKEN CONTINUOUS TAKE, 0 CUTS, 1x REAL-TIME, LOCKED CAMERA, 5 NATURAL FINGERS, ZERO MORPHING. Preserve exact subject, hand grip, and real S0 product geometry across every second.`);
  }

  // 2. Full shot timeline + continuity + mood/lighting
  for (const s of c.shots || []) {
    parts.push(`SHOT ${s.shotId || ''} (${s.startS}-${s.endS}s): ${s.visual}${s.camera ? ` | Camera: ${s.camera}` : ''}${s.action ? ` | Action: ${s.action}` : ''}`);
  }
  if (Array.isArray(c.continuityRules) && c.continuityRules.length) {
    parts.push(`CONTINUITY: ${c.continuityRules.join('; ')}`);
  }

  // 3. Detailed MegaPrompt JSON Product Identity & Physical Anatomy Lock (never truncated to 2 lines!)
  const lockBits = [];
  if (effectiveLock.identity) lockBits.push(`Identity: ${effectiveLock.identity}`);
  if (Array.isArray(effectiveLock.geometry) && effectiveLock.geometry.length) lockBits.push(`Geometry: ${effectiveLock.geometry.join('; ')}`);
  if (Array.isArray(effectiveLock.materials) && effectiveLock.materials.length) lockBits.push(`Materials: ${effectiveLock.materials.join('; ')}`);
  if (Array.isArray(effectiveLock.distinctiveFeatures) && effectiveLock.distinctiveFeatures.length) lockBits.push(`Distinctive features: ${effectiveLock.distinctiveFeatures.join('; ')}`);
  if (resolvedPhysics.hasPackagingRef) {
    if (Array.isArray(effectiveLock.packaging) && effectiveLock.packaging.length) lockBits.push(`Packaging lock: ${effectiveLock.packaging.join('; ')}`);
    if (effectiveLock.logo) lockBits.push(`Logo lock: ${effectiveLock.logo}`);
    if (Array.isArray(effectiveLock.exactText) && effectiveLock.exactText.length) lockBits.push(`Exact visible text: ${effectiveLock.exactText.join('; ')}`);
    lockBits.push('Clear-zone composition: frame product + packaging cleanly in lower/middle 60% leaving unobstructed top 28% negative space for editorial text (ZERO text over packaging)');
  } else {
    lockBits.push('Packaging lock: NO PACKAGING BOX IN THIS SCENE — show bare S0 product only');
  }
  if (lockBits.length) parts.push(`MEGA_PROMPT PRODUCT LOCK:\n${lockBits.join('\n')}`);

  // 4. Full Functional Orientation & Ergonomic Grip Lock (Pass E++)
  const u = m.productLock?.useOrientation;
  if (u && typeof u === 'object') {
    const oBits = [
      u.contactFace || u.contact_face ? `CONTACT_FACE: ${u.contactFace || u.contact_face}` : '',
      u.oppositeFace || u.opposite_face ? `OPPOSITE_BACK_FACE: ${u.oppositeFace || u.opposite_face}` : '',
      u.cameraSees || u.camera_sees ? `CAMERA_SEES: ${u.cameraSees || u.camera_sees}` : '',
      u.grip ? `HAND_GRIP_LAW: ${u.grip}` : '',
      u.failCondition || u.fail_condition ? `HARD_FAIL_FORBIDDEN: ${u.failCondition || u.fail_condition}` : ''
    ].filter(Boolean);
    if (oBits.length) parts.push(`ORIENTATION & GRIP LOCK:\n${oBits.join(' | ')}`);
  }

  // 5. Aesthetic, Lighting & Taste v4 Sony Cinema Anti-AI / Matte Skin Lock
  if (m.taste) {
    const tBits = [m.taste.direction, m.taste.lighting, m.taste.photography].filter(Boolean);
    if (tBits.length) parts.push(`CINEMATOGRAPHY & LIGHTING: ${tBits.join(' | ')}`);
  }
  const museHyper = buildHyperRealPhotographyLock({
    promptText: (c.shots || []).map((s) => `${s.visual || ''} ${s.action || ''}`).join(' '),
    mediaType: 'video',
    modelId: 'muse-video-2-ext',
    cinemaProfile: m.taste?.cinemaProfile || c.cinemaProfile || ''
  });
  parts.push(museHyper.lines.slice(1).join(' '));

  // 6. Full NegativePrompt JSON Constraints (up to 12 constraints — never clipped at 4!)
  const negs = (n?.constraints || [])
    .slice(0, 12)
    .map((x) => `${String(x.severity || 'critical').toUpperCase()} [${x.category || 'product'}]: ${x.instruction}`)
    .filter(Boolean);
  negs.push('CRITICAL [muse_anti_plastic]: zero mid-clip jump cuts, zero plastic/oily specular skin shine on forehead/face/neck/collarbone/shoulders, zero centered AI beauty portrait glare, zero synthetic golden-beige AI wall wash, zero beauty-filter smoothing, zero soft-focus blur on S0 product, zero plastic AI slow-mo, zero morphing handle length, zero extra fingers, zero double-sided bristles, zero garbled Vietnamese packaging text');
  parts.push(`NEGATIVE_PROMPT CONSTRAINTS (STRICTLY FORBIDDEN):\n${negs.join('\n')}`);

  const joined = parts.join('\n');
  return joined.length <= maxChars ? joined : `${joined.slice(0, maxChars - 1).trimEnd()}…`;
}
function falImageSize(ratio){return ({'1:1':'square_hd','9:16':'portrait_16_9','16:9':'landscape_16_9'})[ratio]||'auto';}
export function compileMediaInput(promptPair,selection,sources){
  const m=promptPair.megaPrompt,c=m.creative,params=selection.parameters||{},ratio=params.aspectRatio||params.ratio||m.output.aspectRatio;
  const isRawDramaImage = selection.mediaType === 'image' && params.promptMode === 'raw_drama_image';
  const safeSources = Array.isArray(sources) ? sources : [];
  if(!isRawDramaImage && (!safeSources.length || !safeSources.some(x=>x.kind==='product')))throw new MediaProviderError('media_product_reference_required','At least one trusted product source is required.',409);
  const promptText = m.mediaType === 'image' ? (c.scene || '') : (c.shots || []).map((s) => s.visual || '').join(' ');
  const physics = isRawDramaImage ? null : orderSourcesForPhysics(safeSources, {
    promptText,
    productLock: m.productLock,
    referenceSlotMeta: m.productLock?.referenceSlotMeta || []
  });
  const orderedSources = isRawDramaImage ? safeSources : physics.ordered;
  const sourceUrls=orderedSources.map(x=>x.data_url);
  if(orderedSources.some(x=>typeof x.data_url!=='string'||!(/^data:image\/(?:jpeg|png|webp);base64,/u.test(x.data_url)||(x.fromApprovedJob===true&&/^https:\/\//u.test(x.data_url)))))throw new MediaProviderError('media_product_reference_invalid','A trusted product source is invalid.',409);
  const adapter=adapterFor(selection.provider,selection.mediaType,selection.modelId);
  if(!adapter?.adapterImplemented||adapter.referenceMode==='none')throw new MediaProviderError('media_model_adapter_unavailable','This catalog model cannot run with product references in the current adapter.',409,{blockedReason:adapter?.blockedReason||'provider_schema_not_verified'});
  let duration=null;
  if(selection.mediaType==='video'){
    duration=Number(params.duration||params.segmentSeconds||c.durationS);const min=adapter.durations?.min||4,max=adapter.durations?.max||30;
    if(!Number.isInteger(duration)||duration<min||duration>max)throw new MediaProviderError('media_duration_invalid',`Provider generation duration must be an integer between ${min} and ${max} seconds.`,400);
    if(Number(c.durationS)!==duration)throw new MediaProviderError('media_prompt_duration_mismatch','The verified video prompt must describe exactly one provider segment with the selected segmentSeconds. Longer 45/60 second plans require separate segment prompts and later assembly.',409,{promptDurationSeconds:Number(c.durationS),segmentSeconds:duration,totalDuration:Number(params.totalDuration||duration)});
    if(adapter.aspectRatios?.length&&adapter.aspectRatios[0]!=='auto'&&!adapter.aspectRatios.includes(ratio))throw new MediaProviderError('media_aspect_ratio_invalid',`This model accepts ${adapter.aspectRatios.join(' or ')}.`,400);
  }
  const isMiniMaxImage = /minimax-h3(?:\/image-edit|-image)/i.test(selection.modelId);
  const isMiniMaxVideo = /minimax-(?:h3|hailuo)/i.test(selection.modelId) && selection.mediaType === 'video';
  const isMuseVideo = /^muse-video/i.test(selection.modelId) && selection.mediaType === 'video';
  const isRawMultiShotDrama = isMuseVideo && params.promptMode === 'raw_multishot_drama';
  const finalSources = (isRawMultiShotDrama || isRawDramaImage) ? safeSources : orderedSources;
  const finalSourceUrls = (isRawMultiShotDrama || isRawDramaImage) ? finalSources.map(x=>x.data_url) : sourceUrls;
  const rawDramaPrompt = isRawMultiShotDrama
    ? String((c.shots || []).map((s) => s.visual || '').filter(Boolean).join('\n\n')).trim().slice(0, 12000)
    : isRawDramaImage
      ? String(c.scene || '').trim().slice(0, 12000)
      : '';
  const input={prompt:(isRawMultiShotDrama||isRawDramaImage)?rawDramaPrompt:isMiniMaxImage?compileCompactPrompt(promptPair,orderedSources,1850):isMiniMaxVideo?compileCompactPrompt(promptPair,orderedSources,3500):isMuseVideo?compileMuseDetailedPrompt(promptPair,orderedSources,physics,4400):compileCanonicalPrompt(promptPair,orderedSources,physics)};
  if(selection.mediaType==='image'){
    if(selection.provider==='openrouter'){
      if(finalSourceUrls.length)input.input_references=finalSourceUrls.map(url=>({type:'image_url',image_url:{url}}));
      input.aspect_ratio=ratio;input.n=1;input.quality=params.quality||'high';
    }else if(selection.provider==='apimart'){
      if(selection.modelId==='muse-image-2-ext'){
        input.aspect_ratio=ratio;
        input.resolution=/^2k|4mp$/i.test(String(params.resolution||'1K'))?'2K':'1K';
        input.n=1;
        input.nsfw_check=false;
        if(finalSourceUrls.length)input.image_urls=finalSourceUrls.slice(0,10);
      }else if(selection.modelId==='gpt-image-2.6-ext'){
        input.version=params.version==='sunburst'?'sunburst':'flare';
        input.size=ratio;
        input.resolution=String(params.resolution||'1k').toLowerCase();
        if(params.quality)input.quality=params.quality;
        if(params.outputFormat)input.output_format=params.outputFormat;
        input.n=1;
        input.nsfw_check=false;
        if(finalSourceUrls.length)input.image_urls=finalSourceUrls.slice(0,16);
      }else{
        input.size=ratio;
        input.resolution=String(params.resolution||'1k').toLowerCase();
        input.n=1;
        if(/^gpt-image-2\.6-(?:flare|sunburst)$/i.test(selection.modelId)){
          if(params.quality)input.quality=params.quality;
          input.nsfw_check=false;
        }
        if(finalSourceUrls.length)input.image_urls=finalSourceUrls;
      }
    }else if(selection.provider==='kie'){
      input.aspect_ratio=ratio;
      input.resolution=String(params.resolution||(selection.modelId==='minimax-h3/image-edit'?'2K':'1K')).toUpperCase();
      if(finalSourceUrls.length){
        if(adapter.referenceMode==='image_urls')input.image_urls=finalSourceUrls;
        else input.image_input=finalSourceUrls;
      }
    }else{
      input.image_urls=finalSourceUrls;input.num_images=1;input.output_format=params.outputFormat||'png';
      if(selection.modelId.startsWith('openai/gpt-image-2.5/')){input.image_size=falImageSize(ratio);input.quality=params.quality||'high';input.enable_safety_checker=true;}
      else{input.aspect_ratio=ratio;input.resolution=params.resolution||'1K';input.limit_generations=true;}
    }
    return input;
  }
  input.duration=adapter.durationType==='string'?String(duration):duration;
  input.resolution=params.resolution==='4K'&&selection.modelId.includes('gemini-omni-flash')?'4k':(params.resolution||'720p');
  if(selection.provider==='openrouter'){
    input.aspect_ratio=ratio;input.generate_audio=params.generateAudio===true;
    input.frame_images=[{type:'image_url',image_url:{url:sourceUrls[0]},frame_type:'first_frame'}];
    input.input_references=sourceUrls.map(url=>({type:'image_url',image_url:{url}}));
  }else if(selection.provider==='apimart'){
    if(selection.modelId==='happywan'||selection.modelId==='happywan-prime'){
      input.aspect_ratio=ratio;
      input.resolution=String(params.resolution||'720P').toUpperCase();
      input.generation_type='reference';
      input.omni_reference_task_type='reference';
      input.image_urls=sourceUrls;
      input.audio=params.generateAudio===true;
    }else if(/^MiniMax-/i.test(selection.modelId)){
      const rawRes=String(params.resolution||'768P').toUpperCase();
      const res=selection.modelId==='MiniMax-H3'
        ?(rawRes==='2K'||rawRes==='4K'?'2K':'768P')
        :selection.modelId==='MiniMax-H3-Max'
          ?(['480P','768P','1080P'].includes(rawRes)?rawRes:'768P')
          :(['768P','1080P'].includes(rawRes)?rawRes:'768P');
      input.aspect_ratio=ratio;
      input.resolution=res;
      const validUrls=filterMiniMaxAspectRatios(sourceUrls);
      if(/Hailuo-2\.3-Fast/i.test(selection.modelId)){
        input.first_frame_image=validUrls[0];
      }else{
        input.image_urls=validUrls;
      }
      if(selection.modelId==='MiniMax-H3'||selection.modelId==='MiniMax-H3-Max')input.audio=params.generateAudio===true;
    }else if(/^muse-video/i.test(selection.modelId)){
      input.aspect_ratio=ratio;
      input.resolution='720p';
      input.image_urls=finalSourceUrls.slice(0,10);
      input.nsfw_check=false;
    }else{
      input.size=ratio;
      input.resolution=String(params.resolution||'720p').toLowerCase();
      input.image_urls=sourceUrls;
    }
  }else if(selection.provider==='kie'){
    if(selection.modelId==='minimax-h3/reference-to-video'){
      const rawRes=String(params.resolution||'768P').toUpperCase();
      input.aspect_ratio=ratio;
      input.resolution=rawRes==='2K'||rawRes==='4K'?'2K':'768P';
      input.reference_image_urls=filterMiniMaxAspectRatios(sourceUrls);
    }else{
      input.aspect_ratio=ratio;
      input.resolution=String(params.resolution||'720p').toLowerCase();
      input.first_frame_url=sourceUrls[0];
      input.reference_image_urls=sourceUrls;
    }
  }else if(selection.modelId.includes('seedance-2.5/image-to-video')){
    input.image_url=sourceUrls[0];input.aspect_ratio='auto';input.generate_audio=params.generateAudio===true;
  }else if(selection.modelId.includes('seedance-2.5/reference-to-video')){
    input.task='reference';input.image_urls=sourceUrls;input.aspect_ratio=ratio;input.generate_audio=params.generateAudio===true;
  }else{
    input.aspect_ratio=ratio;if(adapter.referenceMode==='image_url')input.image_url=sourceUrls[0];else input.image_urls=sourceUrls;
  }
  return input;
}

function falResultBase(modelId){if(typeof modelId!=='string'||modelId.length>200||!/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)+$/u.test(modelId))throw new MediaProviderError('media_model_id_invalid','fal model ID is invalid.',400);return `${FAL_QUEUE_BASE}/${modelId}`;}
function collectUrlStrings(value){if(typeof value==='string')return [value];if(Array.isArray(value))return value.flatMap(collectUrlStrings);if(value&&typeof value==='object')return [...collectUrlStrings(value.url),...collectUrlStrings(value.urls),...collectUrlStrings(value.resultUrls)];return [];}
function dataUrlToBlob(dataUrl, index) {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/u.exec(String(dataUrl || ''));
  if (!m) return null;
  const mime = m[1], ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'image/gif' ? 'gif' : 'jpg';
  const binary = atob(m[2]), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { blob: new Blob([bytes], { type: mime }), filename: `ref_s0_${index + 1}.${ext}` };
}
async function resolveApimartVideoImageUrls(imageUrls, env, options) {
  const out = [];
  for (const [idx, raw] of imageUrls.slice(0, 12).entries()) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    if (/^https?:\/\//i.test(raw) || raw.startsWith('asset://')) { out.push(raw); continue; }
    const parsed = dataUrlToBlob(raw, idx);
    if (!parsed) continue;
    const form = new FormData();
    form.append('file', parsed.blob, parsed.filename);
    const up = await providerFetch(`${APIMART_BASE}/uploads/images?retention_days=3`, { method: 'POST', headers: { ...authHeaders('apimart', env), Accept: 'application/json' }, body: form }, { ...options, timeoutMs: 25_000 });
    if (!up.ok) {
      let detail = '';
      try { detail = (await up.text()).replace(/sk-[A-Za-z0-9_-]+/g, '[redacted]').replace(/\s+/g, ' ').trim().slice(0, 220); } catch {}
      throw new MediaProviderError('media_submit_rejected', `apimart reference upload failed with HTTP ${up.status}${detail ? `: ${detail}` : ''}.`, up.status === 401 ? 401 : up.status === 429 ? 429 : 502, { providerStatus: up.status });
    }
    const payload = await readJson(up);
    if (typeof payload?.url !== 'string' || !payload.url.startsWith('https://')) {
      throw new MediaProviderError('media_submit_invalid', 'apimart reference upload omitted a public HTTPS URL.', 502);
    }
    out.push(payload.url);
  }
  return out;
}
async function resolveKieImageUrls(urls, env, options) {
  const out = [];
  for (const [idx, raw] of urls.slice(0, 16).entries()) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    if (/^https?:\/\//i.test(raw)) { out.push(raw); continue; }
    const m = /^data:image\/(jpeg|png|webp|gif);base64,/u.exec(raw);
    if (!m) continue;
    const ext = m[1] === 'png' ? 'png' : m[1] === 'webp' ? 'webp' : m[1] === 'gif' ? 'gif' : 'jpg';
    const up = await providerFetch(KIE_UPLOAD_URL, {
      method: 'POST',
      headers: { ...authHeaders('kie', env), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ base64Data: raw, uploadPath: 'creative-hook-lab/s0', fileName: `ref_s0_${idx + 1}_${Date.now()}.${ext}` })
    }, { ...options, timeoutMs: 25_000 });
    if (!up.ok) {
      let detail = '';
      try { detail = (await up.text()).replace(/sk-[A-Za-z0-9_-]+/g, '[redacted]').replace(/\s+/g, ' ').trim().slice(0, 220); } catch {}
      throw new MediaProviderError('media_submit_rejected', `kie reference upload failed with HTTP ${up.status}${detail ? `: ${detail}` : ''}.`, up.status === 401 ? 401 : up.status === 429 ? 429 : 502, { providerStatus: up.status });
    }
    const payload = await readJson(up);
    const dl = payload?.data?.downloadUrl || payload?.downloadUrl;
    if (typeof dl !== 'string' || !dl.startsWith('https://')) {
      throw new MediaProviderError('media_submit_invalid', 'kie reference upload omitted a public HTTPS downloadUrl.', 502);
    }
    out.push(dl);
  }
  return out;
}
export async function submitMedia(provider,mediaType,modelId,input,env,options={}){
  const headers={'Content-Type':'application/json',Accept:'application/json'};
  let url,body;
  if(provider==='openrouter'){url=`${OPENROUTER_BASE}/${mediaType==='image'?'images':'videos'}`;Object.assign(headers,authHeaders(provider,env));body={model:modelId,...input};}
  else if(provider==='apimart'){if(!/^[a-zA-Z0-9._/-]{2,200}$/u.test(modelId))throw new MediaProviderError('media_model_id_invalid','APIMart model ID is invalid.',400);url=`${APIMART_BASE}/${mediaType==='image'?'images':'videos'}/generations`;Object.assign(headers,authHeaders(provider,env));body={model:modelId,...input};if(mediaType==='video'&&Array.isArray(body.image_urls)&&body.image_urls.some(u=>typeof u==='string'&&u.startsWith('data:image/'))){body.image_urls=await resolveApimartVideoImageUrls(body.image_urls,env,options);}if(mediaType==='video'&&typeof body.first_frame_image==='string'&&body.first_frame_image.startsWith('data:image/')){body.first_frame_image=(await resolveApimartVideoImageUrls([body.first_frame_image],env,options))[0];}}
  else if(provider==='kie'){
    if(!/^[a-zA-Z0-9._/-]{2,200}$/u.test(modelId))throw new MediaProviderError('media_model_id_invalid','KIE model ID is invalid.',400);
    url=`${KIE_BASE}/jobs/createTask`;Object.assign(headers,authHeaders(provider,env));
    const resolvedInput={...input};
    for(const field of ['image_urls','image_input','reference_image_urls']){
      if(Array.isArray(resolvedInput[field])&&resolvedInput[field].some(u=>typeof u==='string'&&u.startsWith('data:image/'))){
        resolvedInput[field]=await resolveKieImageUrls(resolvedInput[field],env,options);
      }
    }
    if(typeof resolvedInput.first_frame_url==='string'&&resolvedInput.first_frame_url.startsWith('data:image/')){
      resolvedInput.first_frame_url=(await resolveKieImageUrls([resolvedInput.first_frame_url],env,options))[0];
    }
    body={model:modelId,input:resolvedInput};
  }
  else if(provider==='fal'){if(!/^[a-zA-Z0-9._/-]+$/u.test(modelId))throw new MediaProviderError('media_model_id_invalid','fal model ID is invalid.',400);url=`${FAL_QUEUE_BASE}/${modelId}`;Object.assign(headers,authHeaders(provider,env),{'X-Fal-No-Retry':'1'});body=input;}
  else if(provider==='replicate'){const parts=modelId.split('/');if(parts.length!==2||parts.some(x=>!/^[a-zA-Z0-9._-]+$/u.test(x)))throw new MediaProviderError('media_model_id_invalid','Replicate model ID is invalid.',400);url=`${REPLICATE_BASE}/models/${parts[0]}/${parts[1]}/predictions`;Object.assign(headers,authHeaders(provider,env),{Prefer:'respond-async'});body={input};}
  else throw new MediaProviderError('media_provider_invalid','Media provider is invalid.',400);
  const response=await providerFetch(url,{method:'POST',headers,body:JSON.stringify(body)},{...options,timeoutMs:mediaType==='image'&&provider==='openrouter'?120_000:30_000});
  if(!response.ok){let detail='';try{const errBody=await response.text();detail=errBody.replace(/sk-[A-Za-z0-9_-]+/g,'[redacted]').replace(/\s+/g,' ').trim().slice(0,260);}catch{}throw new MediaProviderError('media_submit_rejected',`${provider} rejected media submit with HTTP ${response.status}${detail?`: ${detail}`:''}.`,response.status===401?401:response.status===429?429:502,{providerStatus:response.status,...(detail?{providerMessage:detail}:{})});}
  const payload=await readJson(response,mediaType==='image'&&provider==='openrouter'?16_777_216:MAX_JSON_BYTES);
  if(provider==='kie'&&payload?.code!=null&&Number(payload.code)!==200){const c=Number(payload.code);const msg=typeof (payload?.msg??payload?.message)==='string'?String(payload.msg??payload.message).replace(/sk-[A-Za-z0-9_-]+/g,'[redacted]').slice(0,220):'';throw new MediaProviderError('media_submit_rejected',`kie rejected media submit with code ${c}${msg?`: ${msg}`:''}.`,c===401||c===403?401:c===429?429:502,{providerStatus:c>=400&&c<600?c:400,...(msg?{providerMessage:msg}:{})});}
  if(provider==='openrouter'&&mediaType==='image')return {synchronous:true,providerJobId:payload.id||`or-image-${crypto.randomUUID()}`,status:'complete',payload};
  const providerJobId=provider==='fal'?payload.request_id:provider==='apimart'?(Array.isArray(payload?.data)?payload.data[0]?.task_id:(payload?.data?.task_id??payload?.task_id)):provider==='kie'?(payload?.data?.taskId??payload?.taskId):payload.id;
  if(typeof providerJobId!=='string'||!providerJobId)throw new MediaProviderError('media_submit_invalid','Provider omitted the job ID.',502);
  return {synchronous:false,providerJobId,status:'submitted',payload};
}
export async function pollMedia(provider,mediaType,modelId,providerJobId,env,options={}){
  if(!/^[a-zA-Z0-9._:-]{1,200}$/u.test(providerJobId))throw new MediaProviderError('media_provider_job_id_invalid','Provider job ID is invalid.',400);
  let url,headers;
  if(provider==='openrouter'){url=`${OPENROUTER_BASE}/videos/${encodeURIComponent(providerJobId)}`;headers=authHeaders(provider,env);}
  else if(provider==='apimart'){url=`${APIMART_BASE}/tasks/${encodeURIComponent(providerJobId)}`;headers=authHeaders(provider,env);}
  else if(provider==='kie'){url=`${KIE_BASE}/jobs/recordInfo?taskId=${encodeURIComponent(providerJobId)}`;headers=authHeaders(provider,env);}
  else if(provider==='fal'){url=`${falResultBase(modelId)}/requests/${encodeURIComponent(providerJobId)}/status`;headers=authHeaders(provider,env);}
  else{url=`${REPLICATE_BASE}/predictions/${encodeURIComponent(providerJobId)}`;headers=authHeaders(provider,env);}
  const response=await providerFetch(url,{headers:{...headers,Accept:'application/json'}},options);
  if(!response.ok)throw new MediaProviderError('media_poll_failed',`${provider} poll returned HTTP ${response.status}.`,response.status===401?401:502);
  let payload=await readJson(response);
  if(provider==='fal'&&payload.status==='COMPLETED'&&!payload.error){const rr=await providerFetch(`${falResultBase(modelId)}/requests/${encodeURIComponent(providerJobId)}`,{headers:{...headers,Accept:'application/json'}},options);if(!rr.ok)throw new MediaProviderError('media_result_failed',`fal result returned HTTP ${rr.status}.`,502);payload=await readJson(rr);return {status:'complete',payload};}
  if(provider==='fal')return {status:payload.error?'failed':payload.status==='IN_PROGRESS'?'processing':'submitted',payload};
  if(provider==='openrouter')return {status:payload.status==='completed'?'complete':['failed','cancelled','expired'].includes(payload.status)?'failed':'processing',payload};
  if(provider==='apimart'){const st=String(payload?.data?.status??payload?.status??'').toLowerCase();return {status:['completed','succeeded'].includes(st)?'complete':['failed','error','cancelled','canceled'].includes(st)?'failed':'processing',payload};}
  if(provider==='kie'){const st=String(payload?.data?.state??payload?.state??'').toLowerCase();return {status:['success','succeeded','completed'].includes(st)?'complete':['fail','failed','error'].includes(st)?'failed':'processing',payload};}
  return {status:payload.status==='succeeded'?'complete':['failed','canceled'].includes(payload.status)?'failed':'processing',payload};
}
export function extractMediaResult(provider,mediaType,payload){
  const raw=payload?.usage?.cost??payload?.metrics?.cost??payload?.data?.usage?.cost??payload?.data?.cost;
  const kieCredits=provider==='kie'&&(typeof payload?.data?.creditsConsumed==='number'?payload.data.creditsConsumed:typeof payload?.creditsConsumed==='number'?payload.creditsConsumed:null);
  const actualUsd=typeof raw==='number'&&Number.isFinite(raw)&&raw>=0?raw:(typeof kieCredits==='number'&&Number.isFinite(kieCredits)&&kieCredits>=0?Number((kieCredits*0.005).toFixed(6)):null);
  if(provider==='openrouter'&&mediaType==='image'){const inline=(Array.isArray(payload?.data)?payload.data:[]).map(x=>({mediaType:x.media_type||'image/png',base64:x.b64_json})).filter(x=>typeof x.base64==='string');for(const item of inline){if(!['image/png','image/jpeg','image/webp'].includes(item.mediaType))throw new MediaProviderError('media_inline_type_unsupported','Generated image format is not safe to serve through this runtime.',409,{mediaType:item.mediaType});if(!/^[A-Za-z0-9+/]*={0,2}$/u.test(item.base64)||item.base64.length%4!==0)throw new MediaProviderError('media_inline_result_invalid','Generated image bytes are invalid.',502);const approx=Math.floor(item.base64.length*3/4)-(item.base64.endsWith('==')?2:item.base64.endsWith('=')?1:0);if(approx>MAX_INLINE_RESULT_BYTES)throw new MediaProviderError('media_inline_result_too_large','Generated image exceeds the current 11 MB decoded-result safety limit.',409,{maximumBytes:MAX_INLINE_RESULT_BYTES});}if(!inline.length)throw new MediaProviderError('media_inline_result_missing','OpenRouter completed without returning an image.',502);return {actualUsd,inline,urls:[]};}
  let urls=[];
  if(provider==='fal')urls=[payload?.video?.url,payload?.image?.url,...(Array.isArray(payload?.images)?payload.images.map(x=>x?.url):[])].filter(Boolean);
  if(provider==='replicate')urls=Array.isArray(payload?.output)?payload.output:typeof payload?.output==='string'?[payload.output]:[payload?.output?.url].filter(Boolean);
  if(provider==='apimart'){const res=payload?.data?.result??payload?.result??payload?.data??{};urls=[...collectUrlStrings(res.images),...collectUrlStrings(res.videos),...collectUrlStrings(res.url)];}
  if(provider==='kie'){const data=payload?.data??payload??{};let parsed={};if(typeof data.resultJson==='string'&&data.resultJson.trim()){try{parsed=JSON.parse(data.resultJson);}catch{throw new MediaProviderError('media_provider_invalid_response','KIE returned invalid resultJson.',502);}}else if(data.resultJson&&typeof data.resultJson==='object'){parsed=data.resultJson;}urls=[...collectUrlStrings(parsed.resultUrls),...collectUrlStrings(parsed.urls),...collectUrlStrings(parsed.url),...collectUrlStrings(data.resultUrls)];}
  return {actualUsd,inline:[],urls:[...new Set(urls.filter(x=>typeof x==='string'&&x.trim()))].slice(0,10)};
}
function hostMatchesSuffix(host,suffixes){return suffixes.some(s=>host===s||host.endsWith(`.${s}`));}
export function validateProviderAssetUrl(provider,candidate){
  let url;try{url=new URL(candidate);}catch{throw new MediaProviderError('media_asset_url_invalid','Provider asset URL is invalid.',502);}
  if(url.protocol!=='https:'||url.username||url.password||url.port)throw new MediaProviderError('media_asset_url_invalid','Provider asset URL is not allowed.',502);
  const host=url.hostname.toLowerCase();
  if(/^\d{1,3}(?:\.\d{1,3}){3}$/u.test(host)||host.includes(':')||host==='localhost'||host.endsWith('.local')||host.endsWith('.internal'))throw new MediaProviderError('media_asset_url_invalid','Provider asset host is not allowed.',502,{provider});
  const allowed=provider==='fal'?hostMatchesSuffix(host,['storage.googleapis.com','fal.media'])
    :provider==='replicate'?hostMatchesSuffix(host,['replicate.delivery'])
    :provider==='apimart'?hostMatchesSuffix(host,['apimart.ai','getapib.org','minimax.io','minimaxi.com','hailuoai.video','storage.googleapis.com','googleusercontent.com','aliyuncs.com','volces.com','volccdn.com','byteimg.com','bytecdn.cn','myqcloud.com','amazonaws.com','cloudfront.net','r2.dev','r2.cloudflarestorage.com','blob.core.windows.net','b-cdn.net','aiquickdraw.com','museai.cc','museaigen.com','muse.ai'])
    :provider==='kie'?hostMatchesSuffix(host,['kie.ai','aiquickdraw.com','redpandaai.co','minimax.io','minimaxi.com','hailuoai.video','storage.googleapis.com','googleusercontent.com','amazonaws.com','cloudfront.net','r2.dev','r2.cloudflarestorage.com'])
    :false;
  if(!allowed)throw new MediaProviderError('media_asset_url_invalid','Provider asset host is not allowed.',502,{provider,host});
  return url;
}
export const mediaProviderInternals={CURATED,MEDIA_PROVIDERS,APIMART_BASE,KIE_BASE,adapterFor,cleanModel,falResultBase,readJson,MAX_INLINE_RESULT_BYTES};
