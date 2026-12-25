# Beautiful Earth AI — SocialOS Implementation Foundation

## Status

This is an additive foundation on branch `feature/beautiful-earth-ai-foundation`. It does not replace SocialOS CRM, billing, marketplace, authentication, RLS, or existing dashboards.

**Current delivery boundary:** this commit adds the product's agent catalogue and engineering contract. It does not claim that the listed agents are deployed workers, that a video provider is connected, or that cinematic videos can already be generated.

## Product boundaries

- Product: Beautiful Earth AI, a SocialOS content-production workspace.
- Initial content profiles: Beautiful Earth AI (English), धरती पर जन्नत (Hindi), Beautiful Earth AI Marathi.
- Initial pipeline: research → fact review → concept/script → storyboard/shot list → visual assets → narration/audio → edit/render → quality review → rights review → human approval → publishing.
- Public publishing remains disabled until a human approves the exact final video and metadata version.
- Default incremental budget: INR 0. Paid provider calls, GPU purchases, paid hosting, subscriptions and paid generation remain disabled.
- Generated footage must be disclosed as synthetic where appropriate and must not be presented as authentic captured documentary evidence.

## Agent catalogue

See `config/beautiful-earth-ai/agent-registry.json` for the structured catalogue, responsibilities, dependencies, tool permissions and evaluation keys.

The catalogue is a declarative registry, not a running multi-agent system. A role becomes operational only after a worker implementation, validated input/output schema, permitted tool adapter, task-queue integration, execution log and tests exist. Agent count is configurable; actual concurrency must be bounded by tenant quotas, worker capacity and budget policy.

## Cinematic prompt policy

Apply scene-specific instructions on top of the global prompt. Each scene record should carry:
- subject and action;
- geographic/location reference and source;
- time of day, weather and lighting;
- shot size, camera movement and lens intent;
- aspect ratio, frame rate and target duration;
- continuity references and negative constraints;
- source asset IDs, licence/provenance and synthetic-media status.

Global realism prompt:

> Create a highly realistic live-action-style cinematic documentary shot, as if captured by a professional cinema camera. Use physically plausible natural lighting, authentic textures, realistic atmospheric perspective, reflections and shadows, lifelike movement, natural camera motion, realistic depth of field and motion blur, and coherent environmental interactions. Preserve subject, wardrobe, geography, weather, lighting and lens continuity across connected shots. Avoid plastic surfaces, distorted anatomy, flicker, morphing, inconsistent geometry, artificial sharpening and implausible physics.

No prompt can guarantee 100% realism. Quality gates must detect and report defects rather than promise perfection.

## Resolution and render policy

Support capability profiles for 1080p, 4K and 8K. A profile may be selected only when the source assets, provider, encoder, memory and hardware support it. Upscaling must be labelled as upscaled; metadata changes alone do not qualify as 4K/8K.

Use local FFmpeg assembly where installed and feasible. External generation adapters must expose capabilities, cost estimates, consent/approval requirements, job IDs, retries, provenance and failure states. Do not submit paid jobs under the zero-budget default.

## Required implementation sequence

1. Inspect current frontend routes, backend APIs, migrations, RLS policies, task queue and CI before integration.
2. Add tenant-scoped production projects, episodes, scenes, assets, render jobs and approvals through reviewed migrations.
3. Define strict schemas and state machines for production tasks and agent outputs.
4. Connect the registry to the existing durable task queue; enforce idempotency, bounded retries, leases, concurrency and audit events.
5. Add provider-neutral image, video, speech and music adapters. Default to disabled/unconfigured adapters until explicitly connected.
6. Add local render worker and FFmpeg preflight; validate codec, resolution, frame rate, audio and output hashes.
7. Add scene-level quality reports and rights/provenance checks.
8. Add a UI workspace with draft-only project, scene, asset and render views.
9. Add tests for tenant isolation, invalid state transitions, duplicate tasks, budget blocking, missing licence metadata, approval hash mismatch and publishing denial.
10. Run CI and end-to-end tests; report verified results and remaining blockers.

## Non-negotiable safety and security controls

- Never expose service-role keys or provider credentials in browser code, logs or Git.
- Reuse existing authentication and RLS; never weaken tenant boundaries for convenience.
- Validate ownership on every production resource and action.
- Do not let an agent approve its own public action.
- Approval must bind to the exact video hash and metadata hash; any edit invalidates approval.
- YouTube upload and scheduling must reject missing/expired approval, missing OAuth, missing rights review, or disabled publishing policy.
- No autonomous customer messaging, paid ads, purchases or public publishing.
- Log actor, agent, tenant, input/output references, model/provider, estimated cost, actual cost, retries and final status.

## Definition of done

A capability is complete only when code exists, schemas and permissions are enforced, tests pass, CI is green, and runtime behaviour has been verified. Documentation, prompt text, a registry entry or a UI mockup alone is not evidence of an operational agent or video pipeline.
