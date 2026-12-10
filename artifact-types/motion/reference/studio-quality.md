# Open Motion Studio: editorial motion and quality review

For technology news, product demos, data explainers and software walkthroughs. Use this alongside motion.md, film-api.md and look.md, not instead of them. The approved brief, user assets and native Motion format win. These are creative patterns, not compulsory stock scenes.

## Four reusable story structures

- Tech news: opening fact or question (not an empty logo), what changed, a meaningful visual comparison or mechanism, practical implications, concise close. Attribute dates, claims and numbers; distinguish announced, tested and inferred.
- Product promo: recognizable problem, hero product reveal, demonstration of one benefit at a time, evidence, payoff and call to action. Use supplied identity and real assets, not invented screenshots or testimonials.
- Data explainer: question, scale and baseline, animated comparison, driver or exception, takeaway. Label period, population, units and source. Never fabricate data or truncate a bar baseline to exaggerate a difference. Animate the geometry and its number from the same value.
- Software walkthrough: establish the actual interface, focus the control, show cursor/action and resulting state, explain outcome, close. Use footage or real screenshots first; identify reconstructed screens as illustrations, never simulated proof of real execution.

## Visual system and reusable motion patterns

Choose two type roles, a limited palette, one spacing grid and a recurring shape or movement. Use a deliberate hierarchy, negative space and scene-specific composition. As a 1920x1080 starting point, try 72–112px headlines, 36–48px supporting copy and 80px margins, scaling for other frames and platform safe areas. Inspect Chinese text and fallback fonts. Don't force a layout into every scene.

Use native kit helpers and shared modules: a text reveal by opacity and small translation, a number counting up with matching chart geometry, a card expanding into detail, a matched shape cut, a focus ring following a real UI control. All parameters are pure functions of scene time; set both start and end state every render, including when seeking backward. No timers, wall-clock animation, network calls or frame-dependent mutation.

Example reusable math for a shared JavaScript module (not a new kit API):

```js
function progress(t, start, duration) {
  return Math.max(0, Math.min(1, (t - start) / Math.max(duration, 0.001)));
}
function easeOut(p) { return 1 - (1 - p) ** 3; }
function valueAt(t, start, duration, from, to) {
  return from + (to - from) * easeOut(progress(t, start, duration));
}
```

Call the same valueAt for a chart bar and its number. Draw the label using actual unit and precision. A title can use progress for opacity and valueAt for translation, settling at exactly the final position. Use small stagger offsets only for related elements; avoid a generic parade of cards. Keep code in native shared modules where it will actually be reused. Preserve existing hand edits and shared dependencies.

Typical entrance durations 0.25–0.65s, emphasis 0.15–0.35s, exits 0.2–0.4s; adjust to narration and content. Hard cuts are valid. Match action or visual motif across cuts rather than piling on transition effects. Avoid flashing. Hold readable content long enough, especially the close. Recompose for portrait instead of cropping.

## Audio

Follow sound.md and voice.md. Use an original generated score or authorized uploaded audio; use a restrained palette of cues on meaningful actions. Under narration, leave space in the mix; listen when possible. Do not claim voiceover, music, sync, loudness or export verification that was not actually performed.

## Review-only request

A Studio quality review is not a revision or a production instruction. Do not modify documents, brief, hand edits, assets, exports or project state. Read the existing original film and actual play context; honor user and tool permissions. If stills/check tools are available, use their read-only inspection path, and inspect returned evidence; do not follow look.md's mending steps until explicitly asked. Do not start background jobs or children. If a needed tool is denied or absent, mark the check unavailable. Do not create an MP4 just to review.

Separate findings into confirmed defects, risks requiring further inspection and checks not performed. Give scene ID (or played part), actual playback time where known, severity, evidence and proposed remedy. No blanket pass score. Distinguish a static still from playback, listening and actual export testing. Sample opening, early/middle/late scene points, transitions and the final card, plus any known busiest moments; sample more where needed. Read timing from the current play clock when hand trims/splits/retiming exist rather than assuming scene file durations. Review:

- Structure: native Motion check, missing modules/assets, parser and scene errors.
- Layout: title/label clipping, overlap, contrast, actual font coverage, safe zones, aspect ratio.
- Story and facts: exact product names, sourced numbers and units, truthful UI, consistent brand and narrative.
- Motion: stable seek behavior, visual continuity, enough reading time, rhythm, no unsafe flashes.
- Audio: score/narration presence, cue timing and mix; only call audible checks passed if actually listened.
- Delivery: dimensions, duration, frame rate and outstanding export limitations. A playable preview or successful check is not a successful MP4 export.

When asked to produce or fix, follow native review and guarded-write practices, then recheck affected scenes. Report remaining unknowns and let the user control export.
