#!/usr/bin/env node
/**
 * Creative Hook Lab — Model Context Protocol (MCP) stdio server (zero dependencies).
 * Connects Antigravity agents (Neo High / Opus 5.5) directly to:
 *   1. Local Hero-Finder / R&D HTML report compression (CINAI Context Envelope)
 *   2. Creative Handoff v1 gate validation (G-H1 -> G-H6)
 *   3. Live Cloudflare Worker push/read (/api/integrations/evg/handoff) via Bearer EVG_TOKEN
 *   4. Offline Social Plan Studio HTML + Concept Detail Studio HTML compilation
 *
 * Env:
 *   HOOKLAB_BASE_URL / CHL_BASE_URL  (default: https://100videosaday.happy-candlevn.workers.dev)
 *   EVG_TOKEN / CHL_EVG_TOKEN        (Cloudflare Worker Secret for server-to-server Bearer auth)
 *   CHL_AGENT_ID                     (optional default coding agent: antigravity | codex | claude)
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRdReport, buildAntigravityMcpPrompt } from '../integrations/rd-report-parser.mjs';
import { evaluateHandoffGates } from '../integrations/evg-handoff.mjs';
import { buildModelPriceComparison, planContinuousVideoSegments } from '../integrations/video-segment-planner.mjs';
import { autoSelectVideoTemplate, listVideoTemplates } from '../integrations/video-templates.mjs';
import {
  autoSelectMusePreset,
  buildMuseCinematographyBlock,
  listMusePresets,
  listMuseTopics,
  MUSE_CINEMATOGRAPHY_RULES,
  MUSE_REPO_META
} from '../integrations/muse-video-prompts.mjs';
import { searchExplainerStyles } from '../integrations/explainer-styles-catalog.mjs';
import {
  buildProductViralSearchQueries,
  resolveOrchestrationPlan
} from '../integrations/viral-radar-and-variant-engine.mjs';
import {
  buildSignedPublicAssetUrl,
  buildSignedPublicStreamUrl,
  clampTtlHours
} from '../integrations/public-media-signing.mjs';
import '../prototype-v2/deliverables-export.js';

const DEFAULT_BASE_URL = (process.env.HOOKLAB_BASE_URL || process.env.CHL_BASE_URL || 'https://100videosaday.happy-candlevn.workers.dev').replace(/\/+$/, '');
const SERVER_INFO = { name: 'creative-hook-lab', version: '0.28.0' };
const PROTOCOL_VERSION = '2024-11-05';
const VALID_AGENT_IDS = new Set(['antigravity', 'codex', 'claude']);

export const TOOLS = [
  {
    name: 'chl_parse_rd_report',
    description: 'Parse a local R&D / Hero-Finder HTML or Markdown report into a compressed <=3.5k CINAI Fact Sheet + Dr.PONG sections + Antigravity MCP prompt.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Absolute path to local .html or .md R&D report.' },
        rawText: { type: 'string', description: 'Optional raw HTML/Markdown text if not reading from filePath.' },
        filename: { type: 'string', description: 'Optional display filename.' }
      }
    }
  },
  {
    name: 'chl_validate_handoff',
    description: 'Validate a Creative Handoff v1 JSON payload (or file path) against gates G-H1 through G-H6.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to Creative Handoff v1 JSON file.' },
        handoff: { type: 'object', description: 'Inline Creative Handoff v1 object.' }
      }
    }
  },
  {
    name: 'chl_push_handoff',
    description: 'Push a validated Creative Handoff v1 JSON payload directly to the live Creative Hook Lab Worker (/api/integrations/evg/handoff) using EVG_TOKEN Bearer auth.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to Creative Handoff v1 JSON file.' },
        handoff: { type: 'object', description: 'Inline Creative Handoff v1 object.' },
        projectId: { type: 'string', description: 'Optional existing projectId on Creative Hook Lab.' },
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' }
      }
    }
  },
  {
    name: 'chl_get_project_handoff',
    description: 'Read saved handoffs for a projectId or sku from Creative Hook Lab Worker using EVG_TOKEN Bearer auth.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        sku: { type: 'string' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_export_studios',
    description: 'Compile standalone offline Social Plan Studio HTML and Concept Detail Studio HTML from a Creative Handoff v1 JSON.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to Creative Handoff v1 JSON file.' },
        handoff: { type: 'object', description: 'Inline Creative Handoff v1 object.' },
        outDir: { type: 'string', description: 'Output directory to write the two HTML files.' }
      },
      required: ['outDir']
    }
  },
  {
    name: 'chl_get_angle_radar',
    description: 'Read the live Winning Angle Radar VN report (18 winning angles, KPIs, Gate G9 gaps, media patterns) from Creative Hook Lab Worker (/api/integrations/angle-radar) via EVG_TOKEN.',
    inputSchema: {
      type: 'object',
      properties: {
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' },
        top: { type: 'integer', description: 'Optional number of top angles to summarize (default 18).' }
      }
    }
  },
  {
    name: 'chl_push_angle_radar',
    description: 'Push a Winning Angle Radar VN JSON report (from filePath or inline report object) directly to live Creative Hook Lab Worker (POST /api/integrations/angle-radar) via EVG_TOKEN so /workflow?view=angles updates immediately without redeploying.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to winning-angles.json file.' },
        report: { type: 'object', description: 'Inline winning-angles.json report object.' },
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' }
      }
    }
  },
  {
    name: 'chl_agent_heartbeat',
    description: 'Send a live MCP heartbeat for a coding agent (antigravity, codex, or claude) to Creative Hook Lab so its quota node shows Online.',
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: { type: 'string', enum: ['antigravity', 'codex', 'claude'], description: 'Coding agent ID (defaults to CHL_AGENT_ID env var).' },
        capabilities: {
          oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'object' }],
          description: 'Optional list/map of available local quota capabilities.'
        },
        client_version: { type: 'string', description: 'Optional local client version.' },
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' }
      }
    }
  },
  {
    name: 'chl_list_agent_jobs',
    description: 'List queued or completed coding-agent quota jobs from Creative Hook Lab (/api/integrations/agent-bridge/jobs).',
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: { type: 'string', enum: ['antigravity', 'codex', 'claude'], description: 'Optional filter by coding agent ID.' },
        status: { type: 'string', enum: ['queued', 'claimed', 'complete', 'failed', 'cancelled'], description: 'Optional filter by job status.' },
        project_id: { type: 'string', description: 'Optional filter by projectId.' },
        limit: { type: 'integer', description: 'Optional max jobs to return (1-100).' },
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' }
      }
    }
  },
  {
    name: 'chl_claim_agent_job',
    description: 'Atomically claim a queued coding-agent job before executing it using the local agent quota.',
    inputSchema: {
      type: 'object',
      properties: {
        job_id: { type: 'string', description: 'Job ID to claim (e.g. agjob_...).' },
        agent_id: { type: 'string', enum: ['antigravity', 'codex', 'claude'], description: 'Coding agent ID (defaults to CHL_AGENT_ID env var).' },
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' }
      },
      required: ['job_id']
    }
  },
  {
    name: 'chl_submit_agent_job',
    description: 'Submit the real output (script, JSON, image/video asset URL, or failure reason) for a coding-agent job back to Creative Hook Lab.',
    inputSchema: {
      type: 'object',
      properties: {
        job_id: { type: 'string', description: 'Job ID to complete.' },
        agent_id: { type: 'string', enum: ['antigravity', 'codex', 'claude'], description: 'Coding agent ID (defaults to CHL_AGENT_ID env var).' },
        result: {
          oneOf: [{ type: 'object' }, { type: 'string' }],
          description: 'Generated output object or text produced by the coding agent.'
        },
        asset_url: { type: 'string', description: 'Optional generated media asset URL.' },
        status: { type: 'string', enum: ['complete', 'failed'], description: 'Final job status (default: complete).' },
        error_message: { type: 'string', description: 'Error message if status is failed.' },
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' }
      },
      required: ['job_id']
    }
  },
  {
    name: 'chl_push_concept_pack',
    description: 'MANDATORY before any media generation: push an ad-hook-meat-cta-engine concept pack (chl-ahmc-concept-pack/1.0: product_truth Pass A-E, 3 concepts, 3-5 meats, 1-3 CTAs, distinct variants) to Creative Hook Lab. The Worker runs the AHMC skill gate (JS port of ahmc_gate.py) and stores the gate report; media generation is blocked unless the latest pack passes.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        filePath: { type: 'string', description: 'Path to concept_pack.json' },
        pack: { type: 'object', description: 'Inline concept pack object' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_get_concept_pack',
    description: 'Read the latest AHMC concept pack + gate report for a project from Creative Hook Lab.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_list_projects',
    description: 'List active projects on Creative Hook Lab (/api/integrations/mcp/projects) with projectId, S0 photo count, completed media count, and media budget so staff can command Anti without copying IDs from URLs.',
    inputSchema: {
      type: 'object',
      properties: {
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_list_media_jobs',
    description: 'List real project media jobs, active media budget, and locked S0 product source hashes from Creative Hook Lab (/api/integrations/mcp/media).',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Creative Hook Lab projectId.' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_generate_media',
    description: 'Submit ONE guarded image or video generation job on Creative Hook Lab (/api/integrations/mcp/media/submit) locked to real uploaded S0 product photos and enforcing project media budget.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        provider: { type: 'string', enum: ['apimart', 'kie', 'openrouter', 'fal'] },
        media_type: { type: 'string', enum: ['image', 'video'] },
        model_id: { type: 'string', description: 'e.g. muse-video-2-ext, muse-image-2-ext, gpt-image-2.6-ext, gpt-image-2.6-sunburst, gpt-image-2.6-flare, minimax-h3/reference-to-video, minimax-h3/image-edit, MiniMax-H3, gemini-omni-1.2-flash, happywan-prime, nano-banana-3' },
        prompt: { type: 'string' },
        negative_prompt: { type: 'string' },
        product_lock: { type: 'object', description: 'Optional extra Pass A-E lock merged on top of the AHMC pack product_truth.' },
        negative_constraints: { type: 'array', items: { type: 'string' }, description: 'Extra hard negatives (merged with the variant negatives).' },
        reference_slots: { type: 'array', items: { type: 'integer' }, description: 'Optional ordered S0 slot numbers to send as references (defaults to variant.reference_slots).' },
        reference_job_ids: { type: 'array', items: { type: 'string' }, description: 'Optional ordered array of completed image mjob_* IDs in this project (up to 16; e.g. @Image1..@Image10 for multi-episode drama without touching the 20-slot source_images cap).' },
        pose_reference_data_url: { type: 'string', description: 'Optional base64 data:image/(jpeg|png|webp);base64,... of an extracted original video frame pinned as Picture 1 (1:1 pose, framing, camera height & lighting lock for Node 05 Clone).' },
        character_ref_job_id: { type: 'string', description: 'Optional completed image mjob_* ID in this project (e.g. approved Clone Keyframe #1) pinned as Picture 2 to lock identical Vietnamese hero character, outfit & bathroom across Shots #2..#5.' },
        first_frame_job_id: { type: 'string', description: 'Optional completed image mjob_* ID in this project to pin as Frame 0 for I2V video generation (Node 05 -> Node 06).' },
        first_frame_only: { type: 'boolean', description: 'When true with first_frame_job_id, send only the approved Frame-0 keyframe (ideal for strict start-frame I2V models).' },
        concept_id: { type: 'string', description: 'REQUIRED: variant id from the latest gate-passed AHMC concept pack (e.g. C01). Prompt defaults to the variant image/video prompt.' },
        parameters: { type: 'object', description: 'e.g. Video: { aspectRatio: "9:16", duration: 15, resolution: "720p", generateAudio: false, promptMode: "standard" | "raw_multishot_drama" } · Image: { aspectRatio: "3:4" | "16:9" | "9:16", resolution: "1k" | "2k", quality: "low" | "medium" | "high", version: "flare" | "sunburst", promptMode: "standard" | "raw_drama_image" }' },
        idempotency_key: { type: 'string' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id', 'provider', 'media_type', 'model_id', 'concept_id']
    }
  },
  {
    name: 'chl_poll_media_job',
    description: 'Poll an existing Creative Hook Lab media job (/api/integrations/mcp/media/:jobId/poll) without replaying paid submit.',
    inputSchema: {
      type: 'object',
      properties: {
        job_id: { type: 'string' },
        baseUrl: { type: 'string' }
      },
      required: ['job_id']
    }
  },
  {
    name: 'chl_resolve_held_media_job',
    description: 'Auditably reconcile a held Creative Hook Lab media job (/api/integrations/mcp/media/:jobId/resolve) after inspecting holdReason/providerError, optionally reactivating the project media budget envelope when zero held jobs remain.',
    inputSchema: {
      type: 'object',
      properties: {
        job_id: { type: 'string', description: 'Held media job ID (mjob_...).' },
        outcome: { type: 'string', enum: ['failed', 'complete'], description: 'Reconciled terminal status (complete requires stored deliverable assets).' },
        reason: { type: 'string', description: 'Required audit explanation (8-300 chars).' },
        actual_usd: { type: 'number', description: 'Optional verified actual USD charged (0..project cap).' },
        reactivate_budget: { type: 'boolean', description: 'If true and zero held jobs remain, reactivate a held budget envelope back to active without changing its limit.' },
        baseUrl: { type: 'string' }
      },
      required: ['job_id', 'outcome', 'reason']
    }
  },
  {
    name: 'chl_recommend_clone_angles',
    description: 'Read 4-platform Winning Angle Radar (TikTok VN, Douyin, IG Reels, FB Reels) + active project S0 truth and rank the highest-fit cloneable angles and winning ads for the product.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        limit: { type: 'integer', description: 'Optional max recommended ads (4-24, default 12).' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_list_clone_blueprints',
    description: 'List saved frame-by-frame Winning-Ad Clone Blueprints (video-reverse-engineer 7-phase) for a project on Creative Hook Lab.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_push_clone_blueprint',
    description: 'Push an Agent-Team-authored (Creative Director + Kongming + video-reverse-engineer) frame-by-frame Clone Blueprint (chl-clone-blueprint/1.0) to Creative Hook Lab D1.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        filePath: { type: 'string', description: 'Path to clone blueprint JSON file.' },
        blueprint: { type: 'object', description: 'Inline chl-clone-blueprint/1.0 object.' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_deploy_clone_concept',
    description: 'Deploy an analyzed Winning-Ad Clone Blueprint into the project AHMC Concept Pack (passes deterministic ad-hook-meat-cta-engine gate) so it becomes a renderable final concept in 10-Concept Demo Studio & Social Plan.',
    inputSchema: {
      type: 'object',
      properties: {
        blueprint_id: { type: 'string', description: 'Saved clone blueprint ID (clbp_...).' },
        baseUrl: { type: 'string' }
      },
      required: ['blueprint_id']
    }
  },
  {
    name: 'chl_upload_source',
    description: 'Upload a real S0 product or packaging reference image (base64 data_url <=256 KiB, <=1600px, up to 20 slots per project) directly to a Creative Hook Lab project via Bearer EVG_TOKEN.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        kind: { type: 'string', enum: ['product', 'packaging'], description: 'Source type (default: product).' },
        filename: { type: 'string' },
        data_url: { type: 'string', description: 'Base64 data:image/(jpeg|png|webp);base64,... URL <=256 KiB.' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id', 'data_url']
    }
  },
  {
    name: 'chl_compare_model_prices',
    description: 'Compare real documented & measured prices across all image and video models (APIMart, KIE, fal, OpenRouter) before generating — including exact multi-clip N x 15s totals for 15s, 30s, 45s, and 60s videos.',
    inputSchema: {
      type: 'object',
      properties: {
        media_type: { type: 'string', enum: ['image', 'video'], description: 'Target media type (default: video).' },
        duration_seconds: { type: 'integer', enum: [15, 30, 45, 60], description: 'Target video duration in seconds (default: 15).' }
      }
    }
  },
  {
    name: 'chl_plan_video_segments',
    description: 'Build a synchronized multi-clip 15s Continuity Video Plan (15s=1 clip, 30s=2x15s, 45s=3x15s, 60s=4x15s) with locked Continuity Bible, Start-Frame Anchor, End-Frame Handoff, per-clip prompts, and cost comparison for any concept.',
    inputSchema: {
      type: 'object',
      properties: {
        duration_seconds: { type: 'integer', enum: [15, 30, 45, 60], description: 'Target total duration (default: 45).' },
        concept: { type: 'object', description: 'Concept object (id, name, hook3s/hook_text, meatScript, cta5).' },
        product_truth: { type: 'object', description: 'S0 product_truth object (identity, must_keep, forbidden_changes).' },
        reference_slots: { type: 'array', items: { type: 'integer' }, description: 'Clean S0 reference slot numbers.' },
        preferred_model: { type: 'string', description: 'Preferred 15s video model (default: apimart:gemini-omni-1.2-flash).' }
      }
    }
  },
  {
    name: 'chl_import_rnd_handoff',
    description: 'Import an R&D Marketing Handoff JSON (HF-SKU-DETAIL-V9.0) + optional compliant concepts into a Multi-SKU Brand project, deterministically computing Unit Economics, Hard Guardrails, 4-Phase MER Budget Taper, Channel Plan, and TT 06/2011 Compliance Audit.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Target Brand project ID.' },
        handoff: { type: 'object', description: 'R&D Handoff JSON object (HF-SKU-DETAIL-V9.0).' },
        concepts: { type: 'array', items: { type: 'object' }, description: 'Optional TT 06/2011 compliant concept variants for this SKU.' },
        sku_code: { type: 'string', description: 'Optional explicit SKU code override (e.g. TM-XABONG-PH55).' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id', 'handoff']
    }
  },
  {
    name: 'chl_get_brand_performance_plan',
    description: 'Fetch the unified Multi-SKU Brand Performance & Social Plan (all SKUs under 1 Brand, rollup GMV/MER budget, Cross-SKU Combo, 4-week calendar, TT 06/2011 compliance audit, and Marketing Staff approval state).',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Brand project ID.' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_select_video_template',
    description: 'Auto-select the best matching TikReel-style 9:16 Video Editing Template (mapped to local Hub 3D Motion Graphic / HyperFrames / video-motion-715 / 5-Pass Reel Edit skills) for a concept or Radar clone before auto-editing generated video assets.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Concept title.' },
        hook_text: { type: 'string', description: '3-second hook text.' },
        angle_id: { type: 'string', description: 'Optional Radar angle ID (A1..A18).' },
        target_duration_s: { type: 'integer', description: 'Target duration in seconds (default 15).' }
      }
    }
  },
  {
    name: 'chl_save_golden_prompt',
    description: 'Save a QA-verified asset\'s Mega Prompt JSON + Negative Prompt JSON into the Golden Prompt Library (for back-fill experience learning and 1-click replay onto 2K / premium models), or back-fill all completed jobs of a project when backfill=true.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Project ID.' },
        job_id: { type: 'string', description: 'Completed media job ID to auto-extract Mega/Negative JSON from D1.' },
        backfill: { type: 'boolean', description: 'If true, idempotently back-fills all completed jobs of project_id into golden_prompt_library.' },
        stage_tier: { type: 'string', enum: ['image_verified', '720p_verified', '2k_promoted', 'premium_promoted'] },
        qa_verdict: { type: 'string', enum: ['pass', 'pass_with_notes', 'needs_retest'] },
        lessons_tags: { type: 'array', items: { type: 'string' }, description: 'Structured experience tags distilled from this run.' },
        notes: { type: 'string', description: 'QA notes & what worked.' },
        promoted_from_id: { type: 'string', description: 'Optional parent Golden Prompt ID if this is a 2K/premium promotion.' },
        mega_prompt: { type: 'object', description: 'Optional direct Mega Prompt JSON when saving without job_id.' },
        negative_prompt: { type: 'object', description: 'Optional direct Negative Prompt JSON when saving without job_id.' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_list_golden_prompts',
    description: 'List QA-verified Golden Prompts (Mega JSON + Negative JSON + lessons tags + active 2-Stage GPT Image / Omni Flash 720p -> 2K policy) so agents learn from past wins and replay proven JSON prompts on 2K / premium models.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Optional project ID filter.' },
        sku_code: { type: 'string', description: 'Optional SKU code filter.' },
        media_type: { type: 'string', enum: ['image', 'video'] },
        stage_tier: { type: 'string', enum: ['image_verified', '720p_verified', '2k_promoted', 'premium_promoted'] },
        limit: { type: 'integer' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_vision_qa_asset',
    description: 'Run the mandatory Red-Team Vision QA Gate (Claude Opus 5.5 Vision / Gemini Vision comparing the generated image pixel-by-pixel against real S0 Back+Front reference photos) to detect double-sided bristles, inverted orientation, handle defects, or foreign props BEFORE approving as Golden Prompt or rendering Stage 2 Video.',
    inputSchema: {
      type: 'object',
      properties: {
        job_id: { type: 'string', description: 'Completed media image job ID (mjob_...).' },
        baseUrl: { type: 'string' }
      },
      required: ['job_id']
    }
  },
  {
    name: 'chl_upload_edited_video',
    description: 'Upload a locally auto-edited long-form MP4 video deliverable (30-60s, mastered -14 LUFS & 2-pass visual QA verified) to Cloudflare D1 via chunked transfer so it plays natively on the live Web App (Desktop/iPad/Mobile) inside the TikReel Template Studio.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Target project ID (proj_...).' },
        file_path: { type: 'string', description: 'Local path to final edited .mp4 file.' },
        template_id: { type: 'string', description: 'TikReel template ID (e.g. tpl-product-demo-3d, tpl-split-compare).' },
        title: { type: 'string' },
        concept_id: { type: 'string' },
        sku_code: { type: 'string' },
        duration_s: { type: 'number' },
        width: { type: 'integer' },
        height: { type: 'integer' },
        fps: { type: 'integer' },
        lufs_measured: { type: 'number' },
        true_peak_db: { type: 'number' },
        agent_recommended: { type: 'boolean' },
        source_job_ids: { type: 'array', items: { type: 'string' } },
        scenes: { type: 'array', items: { type: 'object' } },
        qa_summary: { type: 'object' },
        id: { type: 'string', description: 'Optional deterministic video ID (evid_...) for idempotent re-uploads.' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id', 'file_path', 'template_id']
    }
  },
  {
    name: 'chl_list_edited_videos',
    description: 'List all ready auto-edited long-form video deliverables and queued user template auto-edit requests for a project.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        baseUrl: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'chl_search_muse_prompts',
    description: 'Search and auto-match cinematography grammar presets from awesome-muse-prompts (MIT, 126 curated video/image prompts across 9 topics + 6 anti-plastic realism rules) and compile a Pass E++ product-safe video prompt enhancement block.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', description: 'Optional Muse topic slug (e.g. fashion-closeup-video, selfie-vlog-video, transitions-outfit-change, boyfriend-pov-video, documentary-landscapes, 80s-90s-retro-video, cinematic-story-drama, dance-choreography, ancient-chinese-aesthetics).' },
        query: { type: 'string', description: 'Search keyword or concept description.' },
        angle_id: { type: 'string', description: 'Optional Radar Angle ID (A1..A18) for deterministic matching.' },
        template_id: { type: 'string', description: 'Optional TikReel template ID (tpl-...).' },
        slug: { type: 'string', description: 'Optional exact Muse preset slug to compose.' },
        ratio: { type: 'string', enum: ['9:16', '16:9', '4:3', '3:4', '1:1'] },
        duration_s: { type: 'integer' }
      }
    }
  },
  {
    name: 'chl_submit_cd_review',
    description:
      'Submit a Blind Creative Director Gate (creative-taste-engine Loai 4 rubric: ARC, SEAM, TEXT-LAYER, BRAND-FIT, CRAFT out of 50) + Kongming Product Truth verdict for an edited video deliverable. Server enforces hard SHIP gate (>= 40/50, every criterion >= 7/10, 0 fatal defects, Kongming != FIX_REQUIRED) and rejects fake SHIP with HTTP 422.',
    inputSchema: {
      type: 'object',
      required: ['video_id', 'verdict', 'scores'],
      properties: {
        video_id: { type: 'string', description: 'Edited video deliverable ID (e.g. evid_suongmem_c01_e2e_cd_ship).' },
        verdict: { type: 'string', enum: ['SHIP', 'FIX', 'KILL'] },
        scores: {
          type: 'object',
          required: ['arc', 'seam', 'textLayer', 'brandFit', 'craft'],
          properties: {
            arc: { type: 'number', minimum: 0, maximum: 10 },
            seam: { type: 'number', minimum: 0, maximum: 10 },
            textLayer: { type: 'number', minimum: 0, maximum: 10 },
            brandFit: { type: 'number', minimum: 0, maximum: 10 },
            craft: { type: 'number', minimum: 0, maximum: 10 }
          }
        },
        fatal_defects: { type: 'array', items: { type: 'string' }, description: 'List of LỖI-TỬ defects (must be empty for SHIP).' },
        kongming_verdict: { type: 'string', enum: ['PASS', 'FIX_REQUIRED', 'NOT_RUN'] },
        reviewer: { type: 'string', description: 'Blind CD & Red-Team reviewer identity.' },
        round: { type: 'integer', description: 'Review round number (e.g. 2 after fixing Round 1 defects).' },
        prior_round_summary: { type: 'string', description: 'Summary of earlier blocked round(s) for full audit trail.' },
        notes: { type: 'array', items: { type: 'string' } },
        evidence_sheets: { type: 'array', items: { type: 'string' } },
        lesson_candidates: { type: 'array', items: { type: 'string' } },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_video_production_flow',
    description: 'Manage the 3-Stage Staged Video Production Workflow (Stage 1: pick 1 of 4 template versions + VieNeu-TTS 48kHz TVC voice -> Stage 2: lock CD-approved 15-17s Short Demo -> Stage 3: expand into 30s/45s/60s synchronized multi-clip chain).',
    inputSchema: {
      type: 'object',
      required: ['project_id'],
      properties: {
        project_id: { type: 'string', description: 'Project ID in Creative Hook Lab.' },
        concept_id: { type: 'string', description: 'Concept ID (default C02).' },
        action: {
          type: 'string',
          enum: ['get', 'select_template', 'revoice_demo', 'build_demo', 'lock_demo_17s', 'plan_chain', 'reset_stage1', 'update_cd_direction', 'cd_approve_direction', 'remix_cd_direction'],
          description: 'Workflow step action (default get). Supports Creative Director BGM/FX actions: update_cd_direction, cd_approve_direction, remix_cd_direction.'
        },
        template_id: { type: 'string', description: 'Selected Stage 1 template ID (e.g. tpl-split-compare, tpl-product-demo-3d).' },
        voice_preset: { type: 'string', description: 'Selected VieNeu-TTS v3 Turbo voice preset (4 female: Ngọc Huyền, Trúc Ly, Thục Đoan, Thùy Dung; 3 male: Hải Đăng, Adam, Quang Sơn).' },
        bgm_id: { type: 'string', description: 'Optional Creative Director BGM profile ID (e.g. bgm-botanical-dew, bgm-crisp-lab, bgm-punch-hook).' },
        fx_pack_id: { type: 'string', description: 'Optional Creative Director Visual FX Pack ID (e.g. fx-lab-telemetry, fx-kinetic-editorial).' },
        muse_style_slug: { type: 'string', description: 'Optional Muse Cinematography preset slug.' },
        explainer_style_id: { type: 'string', description: 'Optional doorlessai/explainer-video style ID for build_demo or CD direction.' },
        auto_pick_by_cd: { type: 'boolean', description: 'When true, lets Creative Director auto-select the highest-scoring BGM, Visual FX, Muse & Explainer combo.' },
        cd_approve_now: { type: 'boolean', description: 'When true on update_cd_direction or remix_cd_direction, evaluates the 4 CD gates and approves if all pass.' },
        approved_by: { type: 'string', description: 'Reviewer identifier for cd_approve_direction (default creative-director-neo).' },
        demo_video_id: { type: 'string', description: 'CD-approved 15-17s demo deliverable ID to lock at Stage 2 or remix.' },
        target_chain_duration_s: { type: 'integer', enum: [30, 45, 60], description: 'Target chain length in seconds for Stage 3 (30, 45, or 60).' },
        queue_job: { type: 'boolean', description: 'Queue a video_auto_edit chain expansion job when action=plan_chain.' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_video_clone_run',
    description: 'Manage 8-Node Winning Video Clone Studio runs (01 Video Gốc -> 02 Sản Phẩm S0 -> 03 Phân Tích -> 04 Nhân Vật -> 05 Ảnh Khung -> 06 Clip Video -> 07 Ghép + Phụ Đề -> 08 Bản Làm Lại + Side-by-Side comparison).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'create', 'update_node'], description: 'Operation to perform (default list).' },
        project_id: { type: 'string', description: 'Project ID (required for list and create).' },
        run_id: { type: 'string', description: 'Clone run ID (required for update_node).' },
        source_url: { type: 'string', description: 'Source winning video URL (TikTok, Instagram, Facebook, Douyin, YouTube).' },
        source_title: { type: 'string', description: 'Display title for the source winning clip.' },
        source_thumb_url: { type: 'string', description: 'Optional thumbnail URL for node 01.' },
        product_url: { type: 'string', description: 'Product landing page URL.' },
        product_name: { type: 'string', description: 'Product name for S0 lock.' },
        clone_count: { type: 'integer', description: 'Number of video clones (1-10).' },
        hook_variants: { type: 'integer', description: 'Number of fresh hooks to test (0-10).' },
        video_model_id: { type: 'string', description: 'Video model ID (e.g. gemini-omni-1.2-flash, minimax-h3, seedance-2.5).' },
        voice_preset: { type: 'string', description: 'VieNeu-TTS voice preset (default Thục Đoan).' },
        explainer_style_id: { type: 'string', description: 'Optional Explainer YouTube style ID.' },
        node_key: { type: 'string', description: 'Node key to patch on update_node (analyze, character, keyframes, video_clips, assemble_sub, final_clone).' },
        node_patch: { type: 'object', description: 'Fields to merge into the target node.' },
        status: { type: 'string', enum: ['queued', 'running', 'done', 'failed', 'cancelled'], description: 'Run status on update_node.' },
        progress_label: { type: 'string', description: 'Human-readable progress status.' },
        final_video_id: { type: 'string', description: 'Ready edited_video_deliverables ID for node 08.' },
        final_video_url: { type: 'string', description: 'Stream URL for node 08.' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_search_explainer_styles',
    description: 'Search the 132 MIT-licensed Three.js/Canvas YouTube Explainer Video styles from doorlessai/explainer-video (Vox, Kurzgesagt, Fern, 3Blue1Brown, TED-Ed, Alan Becker across 8 stations, 16:9 and 9:16).',
    inputSchema: {
      type: 'object',
      properties: {
        station: { type: 'string', description: 'Filter by station ID (e.g. 01-product-launch, 02-viral-shorts, 06-science-3d) or all.' },
        query: { type: 'string', description: 'Search keyword (e.g. vox, kurzgesagt, 3blue1brown, fern, cutaway, map, chart).' },
        aspect: { type: 'string', enum: ['16:9', '9:16', ''], description: 'Optional aspect ratio filter.' },
        limit: { type: 'integer', description: 'Maximum styles to return (1-132, default 24).' }
      }
    }
  },
  {
    name: 'chl_caption_studio',
    description: 'Manage Caption Studio, Multi-Platform Publishing Pack (TikTok, Facebook Reels, Instagram Reels, Shopee Video, YouTube Shorts), Observed Post Metrics, and Scoped Taste Rulebook Backfill (propose/activate/rollback/export JSONL).',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['research', 'list', 'generate', 'save', 'approve', 'log_metrics', 'propose_rule', 'activate_rule', 'rollback_rule', 'export_finetune'],
          description: 'Operation to perform (default list).'
        },
        project_id: { type: 'string', description: 'Project ID in Creative Hook Lab (required for all actions except research).' },
        sku_code: { type: 'string', description: 'Optional SKU code filter or scope.' },
        platform: { type: 'string', enum: ['tiktok', 'facebook_reels', 'instagram_reels', 'shopee_video', 'youtube_shorts'], description: 'Optional platform filter/scope.' },
        platforms: { type: 'array', items: { type: 'string' }, description: 'Target platforms for action=generate.' },
        video_id: { type: 'string', description: 'Optional edited video deliverable ID.' },
        concept_id: { type: 'string', description: 'Optional concept ID (default C02).' },
        framework_id: { type: 'string', description: 'Copywriting framework ID (AIDA, PAS, PASS, STORYTELLING, BAB, FAB, HVC, OBJECTION_QA).' },
        tone_mood: { type: 'string', description: 'Tone profile ID (spa_calm, lab_proof, koc_authentic, direct_response, editorial_luxury, pov_relatable).' },
        hook_text: { type: 'string', description: 'Optional hook cue for action=generate.' },
        caption: { type: 'object', description: 'Single caption object for action=save.' },
        captions: { type: 'array', items: { type: 'object' }, description: 'Batch of caption objects (max 30) for action=save.' },
        caption_id: { type: 'string', description: 'Caption ID for action=approve or log_metrics.' },
        qa_status: { type: 'string', enum: ['draft', 'lint_passed', 'cd_approved', 'golden_verified', 'rejected'], description: 'QA promotion status for action=approve.' },
        publish_status: { type: 'string', enum: ['draft', 'ready_to_post', 'scheduled', 'published', 'archived'], description: 'Publishing status for action=approve.' },
        authored_by: { type: 'string', description: 'Author ID when generating/saving.' },
        approved_by: { type: 'string', description: 'Approver ID (must differ from authored_by / proposed_by to block self-approval).' },
        proposed_by: { type: 'string', description: 'Proposer ID for action=propose_rule.' },
        finetune_notes: { type: 'string', description: 'Optional Golden/CD review note.' },
        scheduled_at: { type: 'integer', description: 'Optional UNIX timestamp for scheduled posts.' },
        external_post_id: { type: 'string', description: 'Optional external post ID after publishing.' },
        views: { type: 'integer', description: 'Observed views for action=log_metrics.' },
        ctr_pct: { type: 'number', description: 'Observed CTR % for action=log_metrics.' },
        saves: { type: 'integer', description: 'Observed saves for action=log_metrics.' },
        comments: { type: 'integer', description: 'Observed comments for action=log_metrics.' },
        shares: { type: 'integer', description: 'Observed shares for action=log_metrics.' },
        orders: { type: 'integer', description: 'Observed orders for action=log_metrics.' },
        source_origin: { type: 'string', description: 'Source of observed metrics (e.g. manual_entry, tiktok_analytics).' },
        note: { type: 'string', description: 'Optional note for log_metrics.' },
        recorded_by: { type: 'string', description: 'Recorder identifier for log_metrics.' },
        version_id: { type: 'string', description: 'Taste rule versionId for activate_rule or rollback_rule.' },
        format: { type: 'string', enum: ['jsonl', 'json'], description: 'Export format for action=export_finetune (default jsonl).' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_product_viral_radar',
    description: 'Deep-research & crawl REAL verified viral/hot clips across 6 platforms (TikTok VN, Douyin, Instagram Reels, Facebook Reels, YouTube Shorts, Threads) via Monid.ai or agent research under strict Freshness Gate (max_age_days) & Viral Engagement Gate. Supports Dual-Brain orchestration (MCP: Neo High CD + Opus 5.5 Taste Advisor; Cloud: Opus 5.5 CD -> Sub-Agents).',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'build_queries', 'ingest_clips', 'run_research', 'monid_status', 'monid_crawl', 'delete'],
          description: 'Operation to perform (default list). Use monid_status to check encrypted Monid.ai API key health; monid_crawl to run live 6-platform real-metrics crawl with Freshness + Viral Gates.'
        },
        project_id: { type: 'string', description: 'Project ID in Creative Hook Lab (optional for monid_status).' },
        platform: { type: 'string', enum: ['tiktok_vn', 'douyin', 'instagram_reels', 'facebook_reels', 'youtube_shorts', 'threads'], description: 'Optional platform filter.' },
        platforms: { type: 'array', items: { type: 'string' }, description: 'Target platforms for action=monid_crawl (default all 6: tiktok_vn, douyin, instagram_reels, facebook_reels, youtube_shorts, threads).' },
        keywords_by_platform: { type: 'object', description: 'Optional per-platform keyword overrides for action=monid_crawl.' },
        max_age_days: { type: 'integer', description: 'Freshness Gate max clip age in days for action=monid_crawl (default 90; clips older than this are rejected as outdated).' },
        min_views: { type: 'integer', description: 'Viral Gate minimum real views for action=monid_crawl (default 50000).' },
        min_likes: { type: 'integer', description: 'Viral Gate minimum real likes for action=monid_crawl (default 2000).' },
        max_budget_usd: { type: 'number', description: 'Hard USD spend cap per Monid crawl run (default 0.25).' },
        orchestration_mode: { type: 'string', enum: ['mcp_neo_high', 'cloud_opus'], description: 'Dual-Brain mode (default mcp_neo_high).' },
        product_name: { type: 'string', description: 'Product name for query building/scoring/crawling.' },
        category: { type: 'string', description: 'Product category.' },
        english_name: { type: 'string', description: 'Optional English product keyword for IG Reels / YouTube Shorts / Threads.' },
        chinese_keyword: { type: 'string', description: 'Optional Chinese product keyword for Douyin.' },
        keywords: { type: 'array', items: { type: 'string' }, description: 'Optional product keywords.' },
        pains: { type: 'array', items: { type: 'string' }, description: 'Optional customer pain points.' },
        clips: { type: 'array', items: { type: 'object' }, description: 'Verified real clips array for action=ingest_clips (NEVER fabricate URLs or metrics).' },
        clip_id: { type: 'string', description: 'Clip ID for action=delete.' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_winner_variant_studio',
    description: 'Duplicate a winning cloned video into multiple diverse angle/hook/mood/offer demo variants, inspect/update demos, manage versioned Opus 5.5 Taste Learning rules (with non-self-approval + rollback), and multi-select batch-produce 1, 2, or N variants in one shot.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'duplicate_winner', 'update_demo', 'toggle_select', 'batch_produce', 'list_taste_rules', 'propose_taste_rule', 'approve_taste_rule', 'rollback_taste_rule'],
          description: 'Operation to perform (default list).'
        },
        project_id: { type: 'string', description: 'Project ID in Creative Hook Lab.' },
        parent_run_id: { type: 'string', description: 'Parent winning video_clone_runs ID.' },
        orchestration_mode: { type: 'string', enum: ['mcp_neo_high', 'cloud_opus'], description: 'Dual-Brain mode: mcp_neo_high (CD Neo High + Advisor Opus 5.5 Taste) or cloud_opus (Cloud CD Opus 5.5 -> Sub-Agents).' },
        count: { type: 'integer', description: 'Number of distinct variants to generate (2-6, default 4).' },
        axes: { type: 'array', items: { type: 'string' }, description: 'Optional subset of variation axes (hook_interrupt, angle_swap, setting_mood, voice_pacing, offer_cta, style_preset).' },
        video_model_id: { type: 'string', description: 'Target video model ID (default muse-video-2-ext at $0.012/s).' },
        voice_preset: { type: 'string', description: 'Voice preset name (e.g. Thục Đoan, Hải Đăng).' },
        queue_demo_job: { type: 'boolean', description: 'Queue lightweight demo preview job.' },
        custom_variants: { type: 'array', items: { type: 'object' }, description: 'Optional bespoke CD-authored variant overrides.' },
        variant_id: { type: 'string', description: 'Variant ID for update_demo or toggle_select.' },
        variant_ids: { type: 'array', items: { type: 'string' }, description: 'Array of 1, 2, or N checked variant IDs for toggle_select or batch_produce.' },
        selected: { type: 'boolean', description: 'Selection state for toggle_select.' },
        demo_thumb_url: { type: 'string', description: 'Demo keyframe thumbnail URL for update_demo.' },
        demo_video_url: { type: 'string', description: 'Demo preview video URL for update_demo.' },
        demo_status: { type: 'string', description: 'Demo status (blueprint_ready, demo_queued, demo_ready, producing, done).' },
        hook_text: { type: 'string', description: 'Updated hook text.' },
        cta_text: { type: 'string', description: 'Updated CTA text.' },
        taste_notes: { type: 'array', items: { type: 'string' }, description: 'Updated taste notes.' },
        scope: { type: 'string', description: 'Taste rule scope (global or project:<id>).' },
        rule_id: { type: 'string', description: 'Taste rule ID for approve_taste_rule or rollback_taste_rule.' },
        rule_title: { type: 'string', description: 'Taste rule title for propose_taste_rule.' },
        rule_body: { type: 'object', description: 'Taste rule JSON payload for propose_taste_rule.' },
        source_advisor: { type: 'string', description: 'Proposing advisor (default claude-opus-5.5).' },
        approved_by: { type: 'string', description: 'Independent approver ID (must differ from source_advisor).' },
        eval_notes: { type: 'string', description: 'Evaluation or rollback reason.' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_get_social_publish_bundle',
    description: 'One-shot Social Publishing & Performance Bundle for external page/chatbot agents (e.g. Abi Sales Studio): pulls live Social Plan (4-week calendar + 60/40 Branding/Performance mix + concepts), Performance Plan (Phase 1/2 budget, ROAS, CPA, SKU unit economics, TT 06/2011 compliance), ready edited videos with HMAC-signed public HTTPS stream URLs (ready directly for Meta Graph API POST /{pageId}/videos file_url), ready image assets with signed public URLs, and CD-approved multi-platform captions matched into a ready-to-publish queue.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Hook Lab projectId (optional if sku_code is provided).' },
        sku_code: { type: 'string', description: 'Optional SKU code (e.g. GUASHA-304-269, LUOC-SILICONE-129, TM-SONGXOA-WHT, TM-SUONGMEM-PRO) to auto-resolve project_id and filter deliverables.' },
        platform: { type: 'string', enum: ['facebook_reels', 'tiktok', 'instagram_reels', 'shopee_video', 'youtube_shorts', 'all'], description: 'Target publishing platform (default: facebook_reels).' },
        only_approved: { type: 'boolean', description: 'When true (default), prioritize captions with qaStatus cd_approved/golden_verified and publishStatus ready_to_post/scheduled.' },
        ttl_hours: { type: 'integer', description: 'Validity in hours (1-168, default 48) for HMAC-signed public stream URLs used by Meta Graph API file_url.' },
        include_media_images: { type: 'boolean', description: 'Include top completed image assets with signed public URLs for photo/carousel posts (default: true).' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_sign_public_media_url',
    description: 'Generate a fresh short-lived HMAC-SHA256 signed public HTTPS URL for a Hook Lab edited video (/api/public/edited-videos/:id/stream) or generated media image asset (/api/public/media/assets/:jobId/:idx) so Facebook/Meta Graph API or Messenger can fetch the media directly with zero token exposure.',
    inputSchema: {
      type: 'object',
      properties: {
        video_id: { type: 'string', description: 'Edited video ID (e.g. evid_guasha304_beauty_v4_2k_subbed).' },
        job_id: { type: 'string', description: 'Media runtime job ID (e.g. mjob_...) when signing an image/video media job asset.' },
        asset_index: { type: 'integer', description: 'Asset index for job_id (default 0).' },
        ttl_hours: { type: 'integer', description: 'Link expiry in hours (1-168, default 48).' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_list_templates',
    description: 'Fetch the live merged Video Template Blueprints catalog (Core SSOT + D1 dynamic/cloned templates) with Product-Fit prefiltering (formFactor, sizeCm, hasMirror) and bound G1..G5 QA profiles.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Category pill filter (all, beauty, home_kitchen, supplements_food, fashion, viral_drama, clone_new).' },
        pillar: { type: 'string', description: 'Canonical pillar filter (#1..#7B).' },
        track: { type: 'string', description: 'Production track filter (T1, T1-BEAUTY-RAW, T2, T3-GENERAL, T3-BEAUTY, TVC).' },
        status: { type: 'string', description: 'Status filter (GOLD_VERIFIED, CANDIDATE, DRAFT_CLONE, QUARANTINED).' },
        form_factor: { type: 'string', description: 'Optional product form factor for compatibility prefilter (e.g. small_flat_tool, compact_box_12cm, handheld_brush, bottle_jar, apparel).' },
        size_cm: { type: 'number', description: 'Optional longest product dimension in cm for prefilter.' },
        has_mirror: { type: 'boolean', description: 'Whether the product has a mirror/metallic reflective surface.' },
        include_drafts: { type: 'boolean', description: 'Include DRAFT_CLONE templates (default false).' },
        q: { type: 'string', description: 'Optional keyword search.' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_select_template_lock',
    description: 'Rule #22AL: Either run "Để AI tự chọn" Top-3 recommendation (action="recommend", zero auto-spend) OR lock a chosen video template_id + bound G1..G5 QA profile onto a project before any paid media generation (action="lock" or "get").',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['recommend', 'lock', 'get'], description: 'Operation mode (default: lock).' },
        project_id: { type: 'string', description: 'Hook Lab project ID (required for lock/get).' },
        template_id: { type: 'string', description: 'Chosen template ID or code (e.g. tpl_t3_beauty_duo_2m30 or TPL-07).' },
        product_context: { type: 'object', description: 'Product specs/formFactor/sizeCm/category/goal for fit check or Top-3 recommendation.' },
        selected_by: { type: 'string', description: 'Approver identifier (default: owner).' },
        override_fit_warning: { type: 'boolean', description: 'Explicit owner override if a soft product-fit warning exists.' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_promote_clone_to_template',
    description: 'Convert a Video Clone Studio run into a DRAFT_CLONE template without redeploying (action="from_clone"), OR promote a template lifecycle status (action="promote", GOLD_VERIFIED requires s0GateExit=0, masterGateExit=0, ownerConfirmed=true), OR record Owner OK/REJECT verdict with 2-reject auto-QUARANTINE kill-switch (action="verdict").',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['from_clone', 'promote', 'verdict'], description: 'Lifecycle operation.' },
        clone_run_id: { type: 'string', description: 'Source video_clone_runs ID for action="from_clone".' },
        template_id: { type: 'string', description: 'Target template ID for promote/verdict.' },
        target_status: { type: 'string', enum: ['CANDIDATE', 'GOLD_VERIFIED', 'QUARANTINED'], description: 'Target lifecycle state for action="promote".' },
        qa_proof: { type: 'object', description: 'Mandatory QA proof ({ s0GateExit: 0, masterGateExit: 0, ownerConfirmed: true, goldBoardPath }) when promoting to GOLD_VERIFIED.' },
        preview_video_id: { type: 'string', description: 'Optional verified Hook Lab edited video ID to attach as motion preview loop.' },
        poster_path: { type: 'string', description: 'Optional WebP poster path.' },
        verdict: { type: 'string', enum: ['OK', 'REJECT'], description: 'Owner verdict for action="verdict".' },
        reason: { type: 'string', description: 'Audit note or reject reason.' },
        overrides: { type: 'object', description: 'Optional template title/pillar/track/categories overrides for action="from_clone".' },
        baseUrl: { type: 'string' }
      },
      required: ['action']
    }
  }
];

function resolveToken(env) {
  const token = String(env.EVG_TOKEN || env.CHL_EVG_TOKEN || '').trim();
  if (!token) throw new Error('EVG_TOKEN (or CHL_EVG_TOKEN) environment variable is required.');
  return token;
}

function resolveBase(args, env) {
  return String(args?.baseUrl || env.HOOKLAB_BASE_URL || env.CHL_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

function resolveAgentId(args, env, { required = true } = {}) {
  const raw = String(args?.agent_id || args?.agentId || env.CHL_AGENT_ID || '').trim().toLowerCase();
  if (!raw) {
    if (required) throw new Error('agent_id is required (or set CHL_AGENT_ID environment variable).');
    return '';
  }
  if (!VALID_AGENT_IDS.has(raw)) {
    throw new Error(`Invalid agent_id "${raw}". Must be one of: antigravity, codex, claude.`);
  }
  return raw;
}

async function callHookLabApi(fetchImpl, base, pathUrl, { method = 'GET', token, body } = {}) {
  const headers = {
    Accept: 'application/json',
    'User-Agent': `CreativeHookLab-MCP/${SERVER_INFO.version}`,
    Authorization: `Bearer ${token}`
  };
  const init = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetchImpl(`${base}${pathUrl}`, init);
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
  }
  return payload;
}

async function resolveHandoffArg(args) {
  if (args?.handoff && typeof args.handoff === 'object') return args.handoff;
  if (typeof args?.filePath === 'string' && args.filePath.trim()) {
    return JSON.parse(await readFile(args.filePath.trim(), 'utf8'));
  }
  throw new Error('Provide either handoff object or filePath.');
}

export async function handleToolCall(name, args = {}, deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const env = deps.env || process.env;

  if (name === 'chl_parse_rd_report') {
    let content = typeof args.rawText === 'string' ? args.rawText : '';
    let filename = args.filename || 'rd-report.html';
    if (!content && typeof args.filePath === 'string' && args.filePath.trim()) {
      content = await readFile(args.filePath.trim(), 'utf8');
      filename = path.basename(args.filePath.trim());
    }
    if (!content) throw new Error('Provide filePath or rawText.');
    const parsed = parseRdReport(content, filename);
    const mcpPrompt = buildAntigravityMcpPrompt(parsed, env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL);
    return { ...parsed, mcpPrompt };
  }

  if (name === 'chl_validate_handoff') {
    const handoff = await resolveHandoffArg(args);
    const report = evaluateHandoffGates(handoff);
    return { sku: handoff?.source?.sku || null, handoffVersion: handoff?.handoff_version || null, gates: report };
  }

  if (name === 'chl_push_handoff') {
    const token = String(env.EVG_TOKEN || '').trim();
    if (!token) throw new Error('EVG_TOKEN environment variable is required for server-to-server push.');
    const handoff = await resolveHandoffArg(args);
    const gates = evaluateHandoffGates(handoff);
    if (!gates.safeToIngest) throw new Error(`Handoff failed safety gate: ${JSON.stringify(gates.errors)}`);
    const base = String(args.baseUrl || env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const body = args.projectId ? { projectId: args.projectId, handoff } : { handoff };
    const res = await fetchImpl(`${base}/api/integrations/evg/handoff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'CreativeHookLab-MCP/0.21.0',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
    return { ok: true, baseUrl: base, ...payload };
  }

  if (name === 'chl_get_project_handoff') {
    const token = String(env.EVG_TOKEN || '').trim();
    if (!token) throw new Error('EVG_TOKEN environment variable is required.');
    const base = String(args.baseUrl || env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const qs = new URLSearchParams();
    if (args.projectId) qs.set('projectId', String(args.projectId));
    if (args.sku) qs.set('sku', String(args.sku));
    const res = await fetchImpl(`${base}/api/integrations/evg/handoff?${qs.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'CreativeHookLab-MCP/0.21.0', Authorization: `Bearer ${token}` }
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
    return payload;
  }

  if (name === 'chl_export_studios') {
    const handoff = await resolveHandoffArg(args);
    const outDir = String(args.outDir || '').trim();
    if (!outDir) throw new Error('outDir is required.');
    await mkdir(outDir, { recursive: true });
    const sku = String(handoff?.source?.sku || 'SKU').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const snapshot = {
      project: { id: `mcp_${sku}`, name: handoff?.source?.project_name || sku, product: sku, market: 'Việt Nam' },
      sources: [],
      stages: [],
      drafts: []
    };
    const record = { id: `mcp_handoff_${sku}`, payload: handoff, gates: evaluateHandoffGates(handoff), review: null };
    const socialHtml = globalThis.CreativeDeliverables.compileSocialPlanHtml(globalThis.CreativeDeliverables.buildSocialPlanData(snapshot, record));
    const conceptHtml = globalThis.CreativeDeliverables.compileConceptDetailHtml(globalThis.CreativeDeliverables.buildConceptDetailData(snapshot, record));
    const socialPath = path.join(outDir, `${sku}_Social_Plan_Studio.html`);
    const conceptPath = path.join(outDir, `${sku}_Concept_Detail_Studio.html`);
    await writeFile(socialPath, socialHtml, 'utf8');
    await writeFile(conceptPath, conceptHtml, 'utf8');
    return { ok: true, sku, socialPlanHtml: socialPath, conceptDetailHtml: conceptPath };
  }

  if (name === 'chl_get_angle_radar') {
    const token = String(env.EVG_TOKEN || '').trim();
    if (!token) throw new Error('EVG_TOKEN environment variable is required.');
    const base = String(args.baseUrl || env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const res = await fetchImpl(`${base}/api/integrations/angle-radar`, {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'CreativeHookLab-MCP/0.21.0', Authorization: `Bearer ${token}` }
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
    const topN = Math.max(1, Number(args.top || 18));
    if (payload?.data && Array.isArray(payload.data.angles)) {
      return {
        ok: true,
        source: payload.source,
        id: payload.id || null,
        capturedAt: payload.capturedAt || payload.data?.meta?.captured_at || null,
        kpis: payload.data.kpis || null,
        framework: payload.data.framework || null,
        media_patterns: payload.data.media_patterns || [],
        angles: payload.data.angles.slice(0, topN)
      };
    }
    return payload;
  }

  if (name === 'chl_push_angle_radar') {
    const token = resolveToken(env);
    let report = args?.report && typeof args.report === 'object' ? args.report : null;
    if (!report && typeof args?.filePath === 'string' && args.filePath.trim()) {
      report = JSON.parse(await readFile(args.filePath.trim(), 'utf8'));
    }
    if (!report) throw new Error('Provide either report object or filePath.');
    const base = resolveBase(args, env);
    const payload = await callHookLabApi(fetchImpl, base, '/api/integrations/angle-radar', {
      method: 'POST',
      token,
      body: report
    });
    return { ok: true, baseUrl: base, ...payload };
  }

  if (name === 'chl_agent_heartbeat') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const agentId = resolveAgentId(args, env, { required: true });
    const payload = await callHookLabApi(fetchImpl, base, '/api/integrations/agent-bridge/heartbeat', {
      method: 'POST',
      token,
      body: {
        agentId,
        capabilities: args?.capabilities ?? null,
        clientVersion: args?.client_version || SERVER_INFO.version
      }
    });
    return { ok: true, baseUrl: base, ...payload };
  }

  if (name === 'chl_list_agent_jobs') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const agentId = resolveAgentId(args, env, { required: false });
    const qs = new URLSearchParams();
    if (agentId) qs.set('agentId', agentId);
    if (args?.status) qs.set('status', String(args.status));
    if (args?.project_id) qs.set('projectId', String(args.project_id));
    if (args?.limit) qs.set('limit', String(args.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const payload = await callHookLabApi(fetchImpl, base, `/api/integrations/agent-bridge/jobs${suffix}`, {
      method: 'GET',
      token
    });
    return { ...payload, identifiedAs: env.CHL_AGENT_ID || null };
  }

  if (name === 'chl_claim_agent_job') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const jobId = String(args?.job_id || '').trim();
    if (!jobId) throw new Error('job_id is required.');
    const agentId = resolveAgentId(args, env, { required: true });
    return await callHookLabApi(fetchImpl, base, `/api/integrations/agent-bridge/jobs/${encodeURIComponent(jobId)}/claim`, {
      method: 'POST',
      token,
      body: { agentId, claimedBy: `${agentId}-mcp` }
    });
  }

  if (name === 'chl_submit_agent_job') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const jobId = String(args?.job_id || '').trim();
    if (!jobId) throw new Error('job_id is required.');
    const agentId = resolveAgentId(args, env, { required: true });
    return await callHookLabApi(fetchImpl, base, `/api/integrations/agent-bridge/jobs/${encodeURIComponent(jobId)}/complete`, {
      method: 'POST',
      token,
      body: {
        agentId,
        status: args?.status || 'complete',
        result: args?.result ?? null,
        assetUrl: args?.asset_url || null,
        errorMessage: args?.error_message || null
      }
    });
  }

  if (name === 'chl_push_concept_pack') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    let pack = args?.pack;
    if (!pack && args?.filePath) pack = JSON.parse((await readFile(args.filePath, 'utf8')).replace(/^\uFEFF/, ''));
    if (!pack || typeof pack !== 'object') throw new Error('pack or filePath is required.');
    const headers = { Accept: 'application/json', 'User-Agent': `CreativeHookLab-MCP/${SERVER_INFO.version}`, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    const res = await fetchImpl(`${base}/api/integrations/mcp/concept-pack`, { method: 'POST', headers, body: JSON.stringify({ projectId, pack }) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok && res.status !== 422) throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
    return payload;
  }

  if (name === 'chl_get_concept_pack') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/concept-pack?projectId=${encodeURIComponent(projectId)}`, { method: 'GET', token });
  }

  if (name === 'chl_list_projects') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/projects', {
      method: 'GET',
      token
    });
  }

  if (name === 'chl_list_media_jobs') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/media?projectId=${encodeURIComponent(projectId)}`, {
      method: 'GET',
      token
    });
  }

  if (name === 'chl_generate_media') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/media/submit', {
      method: 'POST',
      token,
      body: {
        projectId,
        provider: args?.provider || 'apimart',
        mediaType: args?.media_type || args?.mediaType,
        modelId: args?.model_id || args?.modelId,
        prompt: args?.prompt,
        negativePrompt: args?.negative_prompt || args?.negativePrompt,
        productLock: args?.product_lock || args?.productLock,
        negativeConstraints: args?.negative_constraints || args?.negativeConstraints,
        referenceSlots: args?.reference_slots || args?.referenceSlots || undefined,
        referenceJobIds: args?.reference_job_ids || args?.referenceJobIds || undefined,
        poseReferenceDataUrl: args?.pose_reference_data_url || args?.poseReferenceDataUrl || undefined,
        characterRefJobId: args?.character_ref_job_id || args?.characterRefJobId || undefined,
        firstFrameJobId: args?.first_frame_job_id || args?.firstFrameJobId || undefined,
        firstFrameOnly: Boolean(args?.first_frame_only ?? args?.firstFrameOnly),
        conceptId: args?.concept_id || args?.conceptId || 'C01',
        goldenPromptId: args?.golden_prompt_id || args?.goldenPromptId || undefined,
        parameters: args?.parameters || undefined,
        idempotencyKey: args?.idempotency_key || args?.idempotencyKey || undefined
      }
    });
  }

  if (name === 'chl_poll_media_job') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const jobId = String(args?.job_id || args?.jobId || '').trim();
    if (!jobId) throw new Error('job_id is required.');
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/media/${encodeURIComponent(jobId)}/poll`, {
      method: 'POST',
      token,
      body: {}
    });
  }

  if (name === 'chl_resolve_held_media_job') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const jobId = String(args?.job_id || args?.jobId || '').trim();
    if (!jobId) throw new Error('job_id is required.');
    const body = {
      outcome: args?.outcome,
      reason: args?.reason,
      reactivateBudget: Boolean(args?.reactivate_budget ?? args?.reactivateBudget)
    };
    if (args?.actual_usd !== undefined || args?.actualUsd !== undefined) {
      body.actualUsd = args?.actual_usd ?? args?.actualUsd;
    }
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/media/${encodeURIComponent(jobId)}/resolve`, {
      method: 'POST',
      token,
      body
    });
  }

  if (name === 'chl_recommend_clone_angles' || name === 'chl_list_clone_blueprints') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    const lim = args?.limit ? `&limit=${encodeURIComponent(args.limit)}` : '';
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/clone-blueprints?projectId=${encodeURIComponent(projectId)}${lim}`, {
      method: 'GET',
      token
    });
  }

  if (name === 'chl_push_clone_blueprint') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    let blueprint = args?.blueprint;
    if (!blueprint && args?.filePath) {
      blueprint = JSON.parse(await readFile(path.resolve(args.filePath), 'utf8'));
    }
    if (!blueprint || typeof blueprint !== 'object') throw new Error('Provide blueprint object or filePath.');
    return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/clone-blueprints', {
      method: 'POST',
      token,
      body: { projectId, blueprint, authoredVia: 'mcp_agent_team' }
    });
  }

  if (name === 'chl_deploy_clone_concept') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const blueprintId = String(args?.blueprint_id || args?.blueprintId || '').trim();
    if (!blueprintId) throw new Error('blueprint_id is required.');
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/clone-blueprints/${encodeURIComponent(blueprintId)}/deploy`, {
      method: 'POST',
      token,
      body: {}
    });
  }

  if (name === 'chl_upload_source') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    const dataUrl = String(args?.data_url || args?.dataUrl || '').trim();
    if (!projectId || !dataUrl) throw new Error('project_id and data_url are required.');
    return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/sources', {
      method: 'POST',
      token,
      body: {
        projectId,
        kind: args?.kind === 'packaging' ? 'packaging' : 'product',
        filename: args?.filename || 'source.jpg',
        dataUrl
      }
    });
  }

  if (name === 'chl_compare_model_prices') {
    return buildModelPriceComparison({
      mediaType: args?.media_type === 'image' ? 'image' : 'video',
      durationSeconds: Number(args?.duration_seconds || 15)
    });
  }

  if (name === 'chl_plan_video_segments') {
    return planContinuousVideoSegments({
      durationSeconds: Number(args?.duration_seconds || 45),
      concept: args?.concept || {},
      productTruth: args?.product_truth || {},
      referenceSlots: args?.reference_slots || [8, 9, 10, 11],
      preferredModel: args?.preferred_model || 'apimart:gemini-omni-1.2-flash'
    });
  }

  if (name === 'chl_import_rnd_handoff') {
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    return await callHookLabApi(fetchImpl, resolveBase(args, env), '/api/integrations/mcp/brand-plan/handoff', {
      method: 'POST',
      token: resolveToken(env),
      body: {
        projectId,
        handoff: args?.handoff,
        concepts: Array.isArray(args?.concepts) ? args.concepts : [],
        ...(args?.sku_code ? { skuCode: args.sku_code } : {})
      }
    });
  }

  if (name === 'chl_get_brand_performance_plan') {
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    return await callHookLabApi(fetchImpl, resolveBase(args, env), `/api/integrations/mcp/brand-plan?projectId=${encodeURIComponent(projectId)}`, {
      method: 'GET',
      token: resolveToken(env)
    });
  }

  if (name === 'chl_select_video_template') {
    const pick = autoSelectVideoTemplate({
      title: args?.title || '',
      hook_text: args?.hook_text || '',
      angleId: args?.angle_id || '',
      target_duration_s: Number(args?.target_duration_s || 15)
    });
    return { ...pick, totalTemplates: listVideoTemplates().length };
  }

  if (name === 'chl_save_golden_prompt') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    if (args?.backfill === true) {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/golden-prompts/backfill', {
        method: 'POST',
        token,
        body: { projectId, forceRefresh: args?.force_refresh === true, notes: args?.notes || undefined }
      });
    }
    return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/golden-prompts', {
      method: 'POST',
      token,
      body: {
        projectId,
        jobId: args?.job_id || args?.jobId || undefined,
        stageTier: args?.stage_tier || args?.stageTier || undefined,
        qaVerdict: args?.qa_verdict || args?.qaVerdict || 'pass',
        lessonsTags: Array.isArray(args?.lessons_tags || args?.lessonsTags) ? (args?.lessons_tags || args?.lessonsTags) : undefined,
        notes: args?.notes || undefined,
        promotedFromId: args?.promoted_from_id || args?.promotedFromId || undefined,
        megaPrompt: args?.mega_prompt || args?.megaPrompt || undefined,
        negativePrompt: args?.negative_prompt || args?.negativePrompt || undefined
      }
    });
  }

  if (name === 'chl_list_golden_prompts') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const qs = new URLSearchParams();
    if (args?.project_id || args?.projectId) qs.set('projectId', String(args.project_id || args.projectId).trim());
    if (args?.sku_code || args?.skuCode) qs.set('skuCode', String(args.sku_code || args.skuCode).trim());
    if (args?.media_type || args?.mediaType) qs.set('mediaType', String(args.media_type || args.mediaType).trim());
    if (args?.stage_tier || args?.stageTier) qs.set('stageTier', String(args.stage_tier || args.stageTier).trim());
    if (args?.limit) qs.set('limit', String(args.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/golden-prompts${suffix}`, {
      method: 'GET',
      token
    });
  }

  if (name === 'chl_vision_qa_asset') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const jobId = String(args?.job_id || args?.jobId || '').trim();
    if (!jobId) throw new Error('job_id is required.');
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/media/${encodeURIComponent(jobId)}/vision-qa`, {
      method: 'POST',
      token,
      body: {}
    });
  }

  if (name === 'chl_upload_edited_video') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    const filePath = String(args?.file_path || args?.filePath || '').trim();
    const templateId = String(args?.template_id || args?.templateId || '').trim();
    if (!projectId || !filePath || !templateId) {
      throw new Error('project_id, file_path, and template_id are required.');
    }
    const rawBytes = await readFile(filePath);
    const chunkRawBytes = 600 * 1024; // 600 KiB raw -> ~800 KiB base64 (safe within D1 1 MB row limit)
    const totalChunks = Math.max(1, Math.ceil(rawBytes.length / chunkRawBytes));

    const initRes = await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/edited-videos/init', {
      method: 'POST',
      token,
      body: {
        id: args?.id || undefined,
        projectId,
        templateId,
        title: args?.title || undefined,
        motionRecipeId: args?.motion_recipe_id || args?.motionRecipeId || undefined,
        hubSkill: args?.hub_skill || args?.hubSkill || undefined,
        conceptId: args?.concept_id || args?.conceptId || 'C01',
        skuCode: args?.sku_code || args?.skuCode || undefined,
        durationS: args?.duration_s ?? args?.durationS ?? 30,
        width: args?.width ?? 720,
        height: args?.height ?? 1280,
        fps: args?.fps ?? 30,
        lufsMeasured: args?.lufs_measured ?? args?.lufsMeasured ?? undefined,
        truePeakDb: args?.true_peak_db ?? args?.truePeakDb ?? undefined,
        agentRecommended: Boolean(args?.agent_recommended ?? args?.agentRecommended),
        sourceJobIds: args?.source_job_ids || args?.sourceJobIds || [],
        scenes: args?.scenes || [],
        qaSummary: args?.qa_summary || args?.qaSummary || undefined,
        origin: args?.origin || undefined
      }
    });
    const videoId = initRes?.video?.id;
    if (!videoId) throw new Error('Edited video init failed to return video.id');

    for (let idx = 0; idx < totalChunks; idx += 1) {
      const slice = rawBytes.subarray(idx * chunkRawBytes, (idx + 1) * chunkRawBytes);
      const base64Chunk = Buffer.from(slice).toString('base64');
      await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/edited-videos/${encodeURIComponent(videoId)}/chunk`, {
        method: 'POST',
        token,
        body: { chunkIndex: idx, base64Chunk }
      });
    }

    const finalRes = await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/edited-videos/${encodeURIComponent(videoId)}/finalize`, {
      method: 'POST',
      token,
      body: { chunkCount: totalChunks }
    });
    return {
      ok: true,
      uploadedChunks: totalChunks,
      uploadedBytes: rawBytes.length,
      video: finalRes?.video || null
    };
  }

  if (name === 'chl_list_edited_videos') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/edited-videos?projectId=${encodeURIComponent(projectId)}`, {
      method: 'GET',
      token
    });
  }

  if (name === 'chl_search_muse_prompts') {
    const topicSlug = String(args?.topic || args?.topicSlug || '').trim();
    const query = String(args?.query || '').trim();
    const angleId = String(args?.angle_id || args?.angleId || '').trim();
    const templateId = String(args?.template_id || args?.templateId || '').trim();
    const slug = String(args?.slug || '').trim();
    const ratio = String(args?.ratio || '').trim();
    const durationS = Number(args?.duration_s || args?.durationS || 15);
    const presets = listMusePresets({ topicSlug, ratio, query });
    const recommended = autoSelectMusePreset(
      { promptText: query, angleId, templateId, museStyleSlug: slug, ratio: ratio || '9:16' },
      { angleId, templateId, museStyleSlug: slug, ratio: ratio || '9:16' }
    );
    const compiled = buildMuseCinematographyBlock({
      mediaType: 'video',
      promptText: query,
      museStyleSlug: slug || recommended.preset.slug,
      angleId,
      templateId,
      ratio: ratio || '9:16',
      durationS
    });
    return {
      ok: true,
      meta: MUSE_REPO_META,
      rules: MUSE_CINEMATOGRAPHY_RULES,
      topics: listMuseTopics(),
      matchedCount: presets.length,
      presets,
      recommended,
      compiled
    };
  }

  if (name === 'chl_submit_cd_review') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const videoId = String(args?.video_id || args?.videoId || '').trim();
    if (!videoId) throw new Error('video_id is required.');
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/edited-videos/${encodeURIComponent(videoId)}/cd-review`, {
      method: 'POST',
      token,
      body: {
        verdict: args?.verdict,
        scores: args?.scores,
        fatalDefects: args?.fatal_defects ?? args?.fatalDefects ?? [],
        kongmingVerdict: args?.kongming_verdict ?? args?.kongmingVerdict ?? 'PASS',
        reviewer: args?.reviewer || 'creative-director-gate (Blind CD)',
        round: args?.round ?? 1,
        priorRoundSummary: args?.prior_round_summary ?? args?.priorRoundSummary ?? '',
        notes: args?.notes || [],
        evidenceSheets: args?.evidence_sheets ?? args?.evidenceSheets ?? [],
        lessonCandidates: args?.lesson_candidates ?? args?.lessonCandidates ?? []
      }
    });
  }

  if (name === 'chl_video_production_flow') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    const conceptId = String(args?.concept_id || args?.conceptId || 'C02').trim() || 'C02';
    const action = String(args?.action || 'get').trim().toLowerCase();
    if (action === 'get') {
      return await callHookLabApi(
        fetchImpl,
        base,
        `/api/integrations/mcp/edited-videos/production-flow?projectId=${encodeURIComponent(projectId)}&conceptId=${encodeURIComponent(conceptId)}`,
        { method: 'GET', token }
      );
    }
    return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/edited-videos/production-flow', {
      method: 'POST',
      token,
      body: {
        projectId,
        conceptId,
        action,
        templateId: args?.template_id ?? args?.templateId,
        voicePreset: args?.voice_preset ?? args?.voicePreset,
        bgmId: args?.bgm_id ?? args?.bgmId,
        fxPackId: args?.fx_pack_id ?? args?.fxPackId,
        museStyleSlug: args?.muse_style_slug ?? args?.museStyleSlug,
        explainerStyleId: args?.explainer_style_id ?? args?.explainerStyleId,
        autoPickByCd: args?.auto_pick_by_cd ?? args?.autoPickByCd,
        cdApproveNow: args?.cd_approve_now ?? args?.cdApproveNow,
        approvedBy: args?.approved_by ?? args?.approvedBy,
        demoVideoId: args?.demo_video_id ?? args?.demoVideoId,
        targetChainDurationS: args?.target_chain_duration_s ?? args?.targetChainDurationS,
        queueJob: Boolean(args?.queue_job ?? args?.queueJob)
      }
    });
  }

  if (name === 'chl_video_clone_run') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const action = String(args?.action || 'list').trim().toLowerCase();
    if (action === 'list') {
      const projectId = String(args?.project_id || args?.projectId || '').trim();
      if (!projectId) throw new Error('project_id is required for list.');
      return await callHookLabApi(
        fetchImpl,
        base,
        `/api/integrations/mcp/video-clone?projectId=${encodeURIComponent(projectId)}`,
        { method: 'GET', token }
      );
    }
    if (action === 'create') {
      const projectId = String(args?.project_id || args?.projectId || '').trim();
      if (!projectId) throw new Error('project_id is required for create.');
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/video-clone', {
        method: 'POST',
        token,
        body: {
          id: args?.id ?? undefined,
          projectId,
          batchLabel: args?.batch_label ?? args?.batchLabel,
          sourceAdId: args?.source_ad_id ?? args?.sourceAdId,
          sourcePlatform: args?.source_platform ?? args?.sourcePlatform,
          sourceUrl: args?.source_url ?? args?.sourceUrl,
          sourceTitle: args?.source_title ?? args?.sourceTitle,
          sourceDurationS: args?.source_duration_s ?? args?.sourceDurationS,
          sourceThumbUrl: args?.source_thumb_url ?? args?.sourceThumbUrl,
          sourceVideoId: args?.source_video_id ?? args?.sourceVideoId,
          sourceVideoUrl: args?.source_video_url ?? args?.sourceVideoUrl,
          sourceLikes: args?.source_likes ?? args?.sourceLikes,
          sourceEngagementTier: args?.source_engagement_tier ?? args?.sourceEngagementTier,
          productUrl: args?.product_url ?? args?.productUrl,
          productName: args?.product_name ?? args?.productName,
          cloneCount: args?.clone_count ?? args?.cloneCount ?? 1,
          hookVariants: args?.hook_variants ?? args?.hookVariants ?? 3,
          videoModelId: args?.video_model_id ?? args?.videoModelId ?? 'gemini-omni-1.2-flash',
          voicePreset: args?.voice_preset ?? args?.voicePreset ?? 'Thục Đoan',
          explainerStyleId: args?.explainer_style_id ?? args?.explainerStyleId ?? null,
          extractedFrames: args?.extracted_frames ?? args?.extractedFrames ?? args?.scenes ?? [],
          extractedWaveform: args?.extracted_waveform ?? args?.extractedWaveform ?? null,
          characters: args?.characters ?? null,
          progressLabel: args?.progress_label ?? args?.progressLabel ?? undefined,
          queueJob: Boolean(args?.queue_job ?? args?.queueJob)
        }
      });
    }
    if (action === 'delete') {
      const runId = String(args?.run_id || args?.runId || '').trim();
      if (!runId) throw new Error('run_id is required for delete.');
      return await callHookLabApi(
        fetchImpl,
        base,
        `/api/integrations/mcp/video-clone/${encodeURIComponent(runId)}`,
        { method: 'DELETE', token }
      );
    }
    if (action === 'update_node') {
      const runId = String(args?.run_id || args?.runId || '').trim();
      if (!runId) throw new Error('run_id is required for update_node.');
      return await callHookLabApi(
        fetchImpl,
        base,
        `/api/integrations/mcp/video-clone/${encodeURIComponent(runId)}/nodes`,
        {
          method: 'POST',
          token,
          body: {
            nodeKey: args?.node_key ?? args?.nodeKey,
            nodePatch: args?.node_patch ?? args?.nodePatch,
            status: args?.status,
            progressLabel: args?.progress_label ?? args?.progressLabel,
            finalVideoId: args?.final_video_id ?? args?.finalVideoId,
            finalVideoUrl: args?.final_video_url ?? args?.finalVideoUrl
          }
        }
      );
    }
    throw new Error(`Invalid chl_video_clone_run action: ${action}`);
  }

  if (name === 'chl_search_explainer_styles') {
    return {
      ok: true,
      ...searchExplainerStyles({
        station: args?.station || 'all',
        query: args?.query || '',
        aspect: args?.aspect || '',
        limit: Number(args?.limit || 24)
      })
    };
  }

  if (name === 'chl_caption_studio') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const action = String(args?.action || 'list').trim().toLowerCase();

    if (action === 'research') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/captions/research', { method: 'GET', token });
    }

    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');

    if (action === 'list') {
      const qs = new URLSearchParams({ projectId });
      if (args?.sku_code || args?.skuCode) qs.set('skuCode', String(args.sku_code || args.skuCode));
      if (args?.platform) qs.set('platform', String(args.platform));
      if (args?.video_id || args?.videoId) qs.set('videoId', String(args.video_id || args.videoId));
      return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/captions?${qs.toString()}`, { method: 'GET', token });
    }

    if (action === 'generate') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/captions/generate', {
        method: 'POST',
        token,
        body: {
          projectId,
          videoId: args?.video_id ?? args?.videoId,
          conceptId: args?.concept_id ?? args?.conceptId,
          platforms: args?.platforms,
          frameworkId: args?.framework_id ?? args?.frameworkId,
          toneMood: args?.tone_mood ?? args?.toneMood,
          hookText: args?.hook_text ?? args?.hookText,
          authoredBy: args?.authored_by ?? args?.authoredBy
        }
      });
    }

    if (action === 'save') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/captions/save', {
        method: 'POST',
        token,
        body: {
          projectId,
          caption: args?.caption,
          captions: args?.captions
        }
      });
    }

    if (action === 'approve') {
      const captionId = String(args?.caption_id || args?.captionId || '').trim();
      if (!captionId) throw new Error('caption_id is required for approve.');
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/captions/approve', {
        method: 'POST',
        token,
        body: {
          projectId,
          captionId,
          qaStatus: args?.qa_status ?? args?.qaStatus,
          publishStatus: args?.publish_status ?? args?.publishStatus,
          approvedBy: args?.approved_by ?? args?.approvedBy,
          finetuneNotes: args?.finetune_notes ?? args?.finetuneNotes,
          scheduledAt: args?.scheduled_at ?? args?.scheduledAt,
          externalPostId: args?.external_post_id ?? args?.externalPostId
        }
      });
    }

    if (action === 'log_metrics') {
      const captionId = String(args?.caption_id || args?.captionId || '').trim();
      if (!captionId) throw new Error('caption_id is required for log_metrics.');
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/captions/metrics', {
        method: 'POST',
        token,
        body: {
          projectId,
          captionId,
          views: args?.views,
          ctrPct: args?.ctr_pct ?? args?.ctrPct,
          saves: args?.saves,
          comments: args?.comments,
          shares: args?.shares,
          orders: args?.orders,
          sourceOrigin: args?.source_origin ?? args?.sourceOrigin,
          note: args?.note,
          recordedBy: args?.recorded_by ?? args?.recordedBy
        }
      });
    }

    if (action === 'propose_rule' || action === 'activate_rule' || action === 'rollback_rule') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/captions/backfill', {
        method: 'POST',
        token,
        body: {
          action,
          projectId,
          skuCode: args?.sku_code ?? args?.skuCode,
          platform: args?.platform,
          proposedBy: args?.proposed_by ?? args?.proposedBy,
          versionId: args?.version_id ?? args?.versionId,
          approvedBy: args?.approved_by ?? args?.approvedBy
        }
      });
    }

    if (action === 'export_finetune') {
      const format = String(args?.format || 'jsonl').trim().toLowerCase() || 'jsonl';
      const urlPath = `/api/integrations/mcp/captions/export-finetune?projectId=${encodeURIComponent(projectId)}&format=${encodeURIComponent(format)}`;
      if (format === 'json') {
        return await callHookLabApi(fetchImpl, base, urlPath, { method: 'GET', token });
      }
      const res = await fetchImpl(`${base}${urlPath}`, {
        method: 'GET',
        headers: {
          Accept: 'application/x-ndjson',
          'User-Agent': `CreativeHookLab-MCP/${SERVER_INFO.version}`,
          Authorization: `Bearer ${token}`
        }
      });
      const text = await res.text();
      if (!res.ok) {
        const parsed = (() => { try { return JSON.parse(text); } catch { return {}; } })();
        throw new Error(`Hook Lab returned HTTP ${res.status}: ${parsed.message || parsed.error || 'unknown_error'}`);
      }
      return {
        ok: true,
        projectId,
        format: 'jsonl',
        count: text ? text.split('\n').filter(Boolean).length : 0,
        jsonl: text
      };
    }

    throw new Error(`Invalid chl_caption_studio action: ${action}`);
  }

  if (name === 'chl_product_viral_radar') {
    const action = String(args?.action || 'list').trim().toLowerCase();
    if (action === 'build_queries') {
      const orchestration = resolveOrchestrationPlan(args?.orchestration_mode || args?.orchestrationMode || 'mcp_neo_high');
      const queries = buildProductViralSearchQueries({
        name: args?.product_name || args?.productName || '',
        category: args?.category || '',
        englishName: args?.english_name || args?.englishName || '',
        chineseKeyword: args?.chinese_keyword || args?.chineseKeyword || '',
        keywords: args?.keywords || [],
        pains: args?.pains || []
      });
      return { ok: true, orchestration, queries };
    }
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    if (action === 'monid_status') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/angle-radar/product-viral/research', {
        method: 'POST',
        token,
        body: { action: 'monid_status' }
      });
    }
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    if (action === 'list') {
      const plat = args?.platform ? `&platform=${encodeURIComponent(args.platform)}` : '';
      return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/angle-radar/product-viral?projectId=${encodeURIComponent(projectId)}${plat}`, {
        method: 'GET',
        token
      });
    }
    if (action === 'ingest_clips' || action === 'run_research' || action === 'monid_crawl' || action === 'delete') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/angle-radar/product-viral/research', {
        method: 'POST',
        token,
        body: {
          action: action === 'ingest_clips' ? 'ingest' : action,
          projectId,
          orchestrationMode: args?.orchestration_mode || args?.orchestrationMode || 'mcp_neo_high',
          productName: args?.product_name || args?.productName,
          category: args?.category,
          englishName: args?.english_name || args?.englishName,
          chineseKeyword: args?.chinese_keyword || args?.chineseKeyword,
          keywords: args?.keywords,
          pains: args?.pains,
          platforms: args?.platforms,
          keywordsByPlatform: args?.keywords_by_platform || args?.keywordsByPlatform,
          maxAgeDays: args?.max_age_days ?? args?.maxAgeDays,
          minViews: args?.min_views ?? args?.minViews,
          minLikes: args?.min_likes ?? args?.minLikes,
          maxBudgetUsd: args?.max_budget_usd ?? args?.maxBudgetUsd,
          clips: args?.clips,
          clipId: args?.clip_id || args?.clipId
        }
      });
    }
    throw new Error(`Invalid chl_product_viral_radar action: ${action}`);
  }

  if (name === 'chl_winner_variant_studio') {
    const action = String(args?.action || 'list').trim().toLowerCase();
    const token = resolveToken(env);
    const base = resolveBase(args, env);

    if (action === 'list_taste_rules') {
      const sc = args?.scope ? `?scope=${encodeURIComponent(args.scope)}` : '';
      return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/taste-rules${sc}`, { method: 'GET', token });
    }
    if (action === 'propose_taste_rule' || action === 'approve_taste_rule' || action === 'rollback_taste_rule') {
      const apiAction = action === 'propose_taste_rule' ? 'propose' : action === 'approve_taste_rule' ? 'approve' : 'rollback';
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/taste-rules', {
        method: 'POST',
        token,
        body: {
          action: apiAction,
          scope: args?.scope || 'global',
          ruleId: args?.rule_id || args?.ruleId,
          ruleTitle: args?.rule_title || args?.ruleTitle,
          ruleBody: args?.rule_body || args?.ruleBody,
          sourceAdvisor: args?.source_advisor || args?.sourceAdvisor || 'claude-opus-5.5',
          approvedBy: args?.approved_by || args?.approvedBy,
          evalNotes: args?.eval_notes || args?.evalNotes
        }
      });
    }

    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required.');
    const parentRunId = String(args?.parent_run_id || args?.parentRunId || '').trim();

    if (action === 'list') {
      const pr = parentRunId ? `&parentRunId=${encodeURIComponent(parentRunId)}` : '';
      return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/video-clone/variants?projectId=${encodeURIComponent(projectId)}${pr}`, {
        method: 'GET',
        token
      });
    }
    if (action === 'duplicate_winner') {
      if (!parentRunId) throw new Error('parent_run_id is required for duplicate_winner.');
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/video-clone/variants/duplicate', {
        method: 'POST',
        token,
        body: {
          projectId,
          parentRunId,
          orchestrationMode: args?.orchestration_mode || args?.orchestrationMode || 'mcp_neo_high',
          count: args?.count ?? 4,
          axes: args?.axes,
          videoModelId: args?.video_model_id || args?.videoModelId || 'muse-video-2-ext',
          voicePreset: args?.voice_preset || args?.voicePreset,
          queueDemoJob: Boolean(args?.queue_demo_job ?? args?.queueDemoJob),
          customVariants: args?.custom_variants || args?.customVariants
        }
      });
    }
    if (action === 'update_demo' || action === 'toggle_select') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/video-clone/variants/demo', {
        method: 'POST',
        token,
        body: {
          action,
          projectId,
          variantId: args?.variant_id || args?.variantId,
          variantIds: args?.variant_ids || args?.variantIds,
          selected: args?.selected,
          demoThumbUrl: args?.demo_thumb_url ?? args?.demoThumbUrl,
          demoVideoUrl: args?.demo_video_url ?? args?.demoVideoUrl,
          demoStatus: args?.demo_status || args?.demoStatus,
          hookText: args?.hook_text || args?.hookText,
          ctaText: args?.cta_text || args?.ctaText,
          voicePreset: args?.voice_preset || args?.voicePreset,
          videoModelId: args?.video_model_id || args?.videoModelId,
          tasteNotes: args?.taste_notes || args?.tasteNotes
        }
      });
    }
    if (action === 'batch_produce') {
      if (!parentRunId) throw new Error('parent_run_id is required for batch_produce.');
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/video-clone/variants/batch-produce', {
        method: 'POST',
        token,
        body: {
          projectId,
          parentRunId,
          variantIds: args?.variant_ids || args?.variantIds || [],
          orchestrationMode: args?.orchestration_mode || args?.orchestrationMode || 'mcp_neo_high',
          videoModelId: args?.video_model_id || args?.videoModelId
        }
      });
    }
    throw new Error(`Invalid chl_winner_variant_studio action: ${action}`);
  }

  if (name === 'chl_sign_public_media_url') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const ttlHours = clampTtlHours(args?.ttl_hours ?? args?.ttlHours ?? 48);
    const videoId = String(args?.video_id || args?.videoId || '').trim();
    const jobId = String(args?.job_id || args?.jobId || '').trim();
    if (videoId) {
      const signed = await buildSignedPublicStreamUrl({ baseUrl: base, videoId, secret: token, ttlHours });
      return { ok: true, kind: 'edited-video-stream', videoId, ...signed };
    }
    if (jobId) {
      const assetIndex = Math.max(0, Number(args?.asset_index ?? args?.assetIndex ?? 0) || 0);
      const signed = await buildSignedPublicAssetUrl({ baseUrl: base, jobId, assetIndex, secret: token, ttlHours });
      return { ok: true, kind: 'media-job-asset', jobId, assetIndex, ...signed };
    }
    throw new Error('Provide either video_id or job_id.');
  }

  if (name === 'chl_get_social_publish_bundle') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const ttlHours = clampTtlHours(args?.ttl_hours ?? args?.ttlHours ?? 48);
    const platform = String(args?.platform || 'facebook_reels').trim().toLowerCase() || 'facebook_reels';
    const onlyApproved = args?.only_approved !== false && args?.onlyApproved !== false;
    const includeImages = args?.include_media_images !== false && args?.includeMediaImages !== false;
    const rawSku = String(args?.sku_code || args?.skuCode || '').trim().toUpperCase();

    const KNOWN_SKU_PROJECT_MAP = {
      'GUASHA-304-269': 'project_e55f0de3-3a20-4463-879f-01c9de99b5ee',
      'LUOC-SILICONE-129': 'proj_d4902e08-2f79-4a04-afaf-36e13c9c7b2b',
      'TM-SONGXOA-WHT': 'proj_d4902e08-2f79-4a04-afaf-36e13c9c7b2b',
      'TM-SUONGMEM-PRO': 'proj_9c5ae97b-3236-4ecf-83ff-41133e687e7b'
    };

    let projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId && rawSku && KNOWN_SKU_PROJECT_MAP[rawSku]) {
      projectId = KNOWN_SKU_PROJECT_MAP[rawSku];
    }
    if (!projectId) {
      const projList = await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/projects', { method: 'GET', token });
      const allProjs = Array.isArray(projList?.projects) ? projList.projects : [];
      if (rawSku) {
        const hit = allProjs.find((p) => `${p.name || ''} ${p.product || ''} ${p.sku || ''}`.toUpperCase().includes(rawSku));
        if (hit) projectId = hit.projectId || hit.id;
      }
      if (!projectId && allProjs.length) {
        projectId = allProjs[0].projectId || allProjs[0].id;
      }
    }
    if (!projectId) throw new Error('project_id or recognizable sku_code is required.');

    const capQs = new URLSearchParams({ projectId });
    if (platform !== 'all') capQs.set('platform', platform);

    const [brandPlanRes, videosRes, captionsRes, mediaRes] = await Promise.all([
      callHookLabApi(fetchImpl, base, `/api/integrations/mcp/brand-plan?projectId=${encodeURIComponent(projectId)}`, { method: 'GET', token }),
      callHookLabApi(fetchImpl, base, `/api/integrations/mcp/edited-videos?projectId=${encodeURIComponent(projectId)}`, { method: 'GET', token }),
      callHookLabApi(fetchImpl, base, `/api/integrations/mcp/captions?${capQs.toString()}`, { method: 'GET', token }),
      includeImages
        ? callHookLabApi(fetchImpl, base, `/api/integrations/mcp/media?projectId=${encodeURIComponent(projectId)}`, { method: 'GET', token }).catch(() => ({ jobs: [] }))
        : Promise.resolve({ jobs: [] })
    ]);

    const masterPlan = brandPlanRes?.masterPlan || {};
    const readyRaw = (videosRes?.videos || []).filter((v) => v && v.status === 'ready');
    const readyVideos = await Promise.all(readyRaw.map(async (v) => {
      const signed = await buildSignedPublicStreamUrl({ baseUrl: base, videoId: v.id, secret: token, ttlHours });
      return {
        videoId: v.id,
        title: v.title,
        skuCode: v.skuCode || rawSku || null,
        conceptId: v.conceptId || null,
        templateId: v.templateId || null,
        durationS: v.durationS ?? null,
        width: v.width ?? null,
        height: v.height ?? null,
        fps: v.fps ?? null,
        sizeBytes: v.sizeBytes ?? null,
        sizeMB: v.sizeBytes ? Number((Number(v.sizeBytes) / 1048576).toFixed(2)) : null,
        agentRecommended: Boolean(v.agentRecommended),
        cdStatus: v.cdStatus || null,
        cdScore: v.cdScore ?? null,
        qaSummary: v.qaSummary || null,
        publicSignedStreamUrl: signed.url,
        publicSignedDownloadUrl: signed.downloadUrl,
        signedExpiresAt: signed.expiresAt,
        signedExpiresAtIso: signed.expiresAtIso,
        updatedAt: v.updatedAt ?? null
      };
    }));
    const videoById = new Map(readyVideos.map((v) => [v.videoId, v]));

    const readyImages = [];
    if (includeImages) {
      const imgJobs = (mediaRes?.jobs || [])
        .filter((j) => j && j.mediaType === 'image' && j.status === 'complete')
        .slice(0, 12);
      for (const j of imgJobs) {
        const signed = await buildSignedPublicAssetUrl({ baseUrl: base, jobId: j.id, assetIndex: 0, secret: token, ttlHours });
        readyImages.push({
          jobId: j.id,
          modelId: j.modelId || null,
          conceptId: j.conceptId || null,
          createdAt: j.createdAt ?? null,
          publicSignedImageUrl: signed.url,
          signedExpiresAtIso: signed.expiresAtIso
        });
      }
    }

    const rawCaps = Array.isArray(captionsRes?.captions) ? captionsRes.captions : [];
    const filteredCaps = rawCaps.filter((c) => {
      if (!c) return false;
      if (rawSku && c.skuCode && String(c.skuCode).toUpperCase() !== rawSku) return false;
      if (onlyApproved) {
        const qaOk = ['cd_approved', 'golden_verified'].includes(String(c.qaStatus || ''));
        const pubOk = ['ready_to_post', 'scheduled', 'draft'].includes(String(c.publishStatus || ''));
        return qaOk && pubOk;
      }
      return true;
    });

    const weeks = Array.isArray(masterPlan.weeks) ? masterPlan.weeks : [];
    const concepts = Array.isArray(masterPlan.concepts) ? masterPlan.concepts : [];
    const publishQueue = filteredCaps.map((c, idx) => {
      const vid = c.videoId ? (videoById.get(c.videoId) || null) : null;
      const weekSlot = weeks.length ? weeks[idx % weeks.length] : null;
      const conceptMatch = concepts.find((x) => x && (x.id === c.conceptId || x.conceptId === c.conceptId)) || null;
      const postType = vid ? 'video' : (readyImages.length ? 'photo' : 'text');
      const mediaUrls = vid ? [vid.publicSignedStreamUrl] : (readyImages.length ? [readyImages[0].publicSignedImageUrl] : []);
      return {
        queueIndex: idx + 1,
        captionId: c.id,
        videoId: c.videoId || null,
        skuCode: c.skuCode || vid?.skuCode || rawSku || null,
        platform: c.platform,
        qaStatus: c.qaStatus,
        publishStatus: c.publishStatus,
        lintPass: Boolean(c.lintPass),
        title: c.title,
        hookLine: c.hookLine,
        fullCaption: c.fullCaption,
        hashtags: c.hashtags || [],
        publishingTipVi: c.publishingTipVi || null,
        postType,
        publicSignedMediaUrl: mediaUrls[0] || null,
        signedExpiresAtIso: vid?.signedExpiresAtIso || readyImages[0]?.signedExpiresAtIso || null,
        videoDurationS: vid?.durationS ?? null,
        videoSizeMB: vid?.sizeMB ?? null,
        agentRecommended: Boolean(vid?.agentRecommended),
        socialPlanWeek: weekSlot ? { week: weekSlot.week || weekSlot.weekNumber || (idx % weeks.length) + 1, theme: weekSlot.theme || weekSlot.focus || weekSlot.title || null, goal: weekSlot.goal || weekSlot.kpi || null } : null,
        conceptBrief: conceptMatch ? { id: conceptMatch.id || conceptMatch.conceptId, title: conceptMatch.title || conceptMatch.name || null, angle: conceptMatch.angle || conceptMatch.hook || null, track: conceptMatch.track || conceptMatch.bucket || null } : null,
        abiSalesStudioPostPayload: {
          skuCode: c.skuCode || vid?.skuCode || rawSku || null,
          postType,
          caption: c.fullCaption,
          mediaUrls,
          publishNow: false,
          autoCommentDmEnabled: true
        }
      };
    });

    return {
      ok: true,
      generatedAt: new Date().toISOString(),
      project: {
        projectId,
        name: brandPlanRes?.project?.name || null,
        product: brandPlanRes?.project?.product || null,
        skuCode: rawSku || masterPlan?.skus?.[0]?.skuCode || null,
        workflowUrl: `${base}/workflow?projectId=${encodeURIComponent(projectId)}`
      },
      socialPlan: {
        brandName: masterPlan.brandName || null,
        overallApprovalStatus: masterPlan.overallApprovalStatus || null,
        creativePortfolioMix: masterPlan.creativePortfolioMix || null,
        weeks,
        conceptsCount: concepts.length,
        concepts: concepts.slice(0, 12)
      },
      performancePlan: {
        brandRollup: masterPlan.brandRollup || null,
        skus: masterPlan.skus || [],
        combos: masterPlan.combos || [],
        complianceSummary: masterPlan.complianceSummary || null
      },
      summary: {
        platformFilter: platform,
        onlyApproved,
        ttlHours,
        readyVideosCount: readyVideos.length,
        readyImagesCount: readyImages.length,
        captionsMatchedCount: filteredCaps.length,
        publishQueueCount: publishQueue.length
      },
      publishQueue,
      readyVideos,
      readyImages,
      postPublishFeedbackLoop: {
        markPublishedTool: 'chl_caption_studio',
        markPublishedExampleArgs: {
          action: 'approve',
          project_id: projectId,
          caption_id: publishQueue[0]?.captionId || '<captionId>',
          qa_status: 'cd_approved',
          publish_status: 'published',
          approved_by: 'abi-sales-studio-publisher',
          external_post_id: '<fbPostId_from_meta>'
        },
        logMetricsExampleArgs: {
          action: 'log_metrics',
          project_id: projectId,
          caption_id: publishQueue[0]?.captionId || '<captionId>',
          views: 0,
          comments: 0,
          shares: 0,
          orders: 0,
          source_origin: 'abi_sales_studio_meta_sync',
          recorded_by: 'abi-sales-studio-publisher'
        }
      }
    };
  }

  if (name === 'chl_list_templates') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const qs = new URLSearchParams();
    if (args?.category) qs.set('category', String(args.category));
    if (args?.pillar) qs.set('pillar', String(args.pillar));
    if (args?.track) qs.set('track', String(args.track));
    if (args?.status) qs.set('status', String(args.status));
    if (args?.form_factor || args?.formFactor) qs.set('formFactor', String(args.form_factor || args.formFactor));
    if (args?.size_cm || args?.sizeCm) qs.set('sizeCm', String(args.size_cm || args.sizeCm));
    if (args?.has_mirror || args?.hasMirror) qs.set('hasMirror', '1');
    if (args?.include_drafts || args?.includeDrafts) qs.set('includeDrafts', '1');
    if (args?.q) qs.set('q', String(args.q));
    const qstr = qs.toString() ? `?${qs.toString()}` : '';
    return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/templates${qstr}`, { method: 'GET', token });
  }

  if (name === 'chl_select_template_lock') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const action = String(args?.action || 'lock').toLowerCase();
    if (action === 'recommend') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/templates/recommend', {
        method: 'POST',
        token,
        body: args?.product_context || args?.productContext || args || {}
      });
    }
    const projectId = String(args?.project_id || args?.projectId || '').trim();
    if (!projectId) throw new Error('project_id is required for action lock/get.');
    if (action === 'get') {
      return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/templates/select-lock?projectId=${encodeURIComponent(projectId)}`, { method: 'GET', token });
    }
    const templateId = String(args?.template_id || args?.templateId || '').trim();
    if (!templateId) throw new Error('template_id is required for action lock.');
    return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/templates/select-lock', {
      method: 'POST',
      token,
      body: {
        projectId,
        templateId,
        productContext: args?.product_context || args?.productContext || {},
        selectedBy: args?.selected_by || args?.selectedBy || 'owner',
        overrideFitWarning: Boolean(args?.override_fit_warning ?? args?.overrideFitWarning)
      }
    });
  }

  if (name === 'chl_promote_clone_to_template') {
    const token = resolveToken(env);
    const base = resolveBase(args, env);
    const action = String(args?.action || '').toLowerCase();
    if (action === 'from_clone') {
      return await callHookLabApi(fetchImpl, base, '/api/integrations/mcp/templates/from-clone', {
        method: 'POST',
        token,
        body: {
          cloneRunId: args?.clone_run_id || args?.cloneRunId || '',
          overrides: args?.overrides || {}
        }
      });
    }
    const templateId = String(args?.template_id || args?.templateId || '').trim();
    if (!templateId) throw new Error('template_id is required for promote/verdict.');
    if (action === 'promote') {
      return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/templates/${encodeURIComponent(templateId)}/promote`, {
        method: 'POST',
        token,
        body: {
          targetStatus: args?.target_status || args?.targetStatus || 'GOLD_VERIFIED',
          qaProof: args?.qa_proof || args?.qaProof || null,
          previewVideoId: args?.preview_video_id || args?.previewVideoId || null,
          posterPath: args?.poster_path || args?.posterPath || null,
          notes: args?.reason || ''
        }
      });
    }
    if (action === 'verdict') {
      return await callHookLabApi(fetchImpl, base, `/api/integrations/mcp/templates/${encodeURIComponent(templateId)}/verdict`, {
        method: 'POST',
        token,
        body: {
          verdict: args?.verdict,
          reason: args?.reason || '',
          qaProof: args?.qa_proof || args?.qaProof || null
        }
      });
    }
    throw new Error(`Unsupported action: ${action}`);
  }

  throw new Error(`Unknown tool: ${name}`);
}

export async function handleJsonRpc(message, deps = {}) {
  const { id, method, params } = message || {};
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
    };
  }
  if (method === 'notifications/initialized' || method === 'ping') {
    return id !== undefined ? { jsonrpc: '2.0', id, result: {} } : null;
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }
  if (method === 'tools/call') {
    try {
      const data = await handleToolCall(params?.name, params?.arguments || {}, deps);
      return {
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
      };
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id,
        result: { isError: true, content: [{ type: 'text', text: String(error?.message || error) }] }
      };
    }
  }
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  };
}

// Stdio framing loop when executed directly
const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', async (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
        continue;
      }
      const reply = await handleJsonRpc(parsed);
      if (reply) process.stdout.write(JSON.stringify(reply) + '\n');
    }
  });
}
