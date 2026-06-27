# Crucifixion and Tamid Content Design

Date: 2026-06-28
Status: Design approved, implementation not started

## Goal

Add the central New Testament connection to the "상번제란?" page: Jesus Christ was crucified and died in the same time frame as the daily burnt offering hours, becoming the reality of the Old Testament sacrificial lamb.

The page should show that the fixed prayer rhythm is not only a historical habit. It rests on the truth that Christ, the true sacrifice, opened the way for believers to approach God in prayer.

## Current Context

The app is a static PWA served by Cloudflare Workers. The relevant content lives in `public/index.html` under `#panel-about`.

The page already explains this sequence:

1. Old Testament Tamid offering: morning and evening lambs.
2. Prayer continues the sacrificial rhythm after the temple context.
3. Daniel, Zechariah, Peter, John, Cornelius, and Peter's roof vision show fixed prayer times.

Existing illustrations are stored under `public/art/*.jpg` and rendered through `<figure class="art">`. The new illustration should follow that pattern.

## Approved Placement

Insert the new crucifixion section after the Zechariah illustration and before the paragraph that begins:

> 신약 시대의 성도들도 상번제의 시간을 따라 ...

This placement makes the flow:

1. Old Testament daily sacrifice.
2. Prayer as sacrifice-like worship.
3. Fixed prayer time at the threshold of the New Testament.
4. Christ as the true sacrificial offering at the Tamid hours.
5. New Testament believers continuing fixed-time prayer.

## Content Requirements

The new section must be faithful to the biblical text and avoid overstatement.

Use Mark 15 as the main textual basis:

- Mark 15:25: Jesus was crucified at "제삼시", approximately 9 a.m.
- Mark 15:33-34: darkness covered the land from "제육시" to "제구시", and at "제구시" Jesus cried out.
- Mark 15:37: Jesus cried out with a loud voice and died.

Use Korean explanatory prose that says "오전 9시 무렵" and "오후 3시 무렵" rather than claiming a modern clock exactness beyond the text.

The theological emphasis must be:

- The Old Testament lambs of the daily burnt offering prefigured Christ.
- Jesus became the true sacrificial offering through the cross.
- New Testament prayer is grounded in Christ's sacrifice, not in human merit or mere religious habit.

Do not add the claim that "Jesus prayed at the prayer time." The approved focus is not Jesus' prayer act on the cross, but Jesus himself becoming the sacrifice.

## Proposed Page Copy

Implementation should use this meaning, with small wording edits allowed for rhythm:

> 그리고 상번제의 시간은 십자가에서 가장 깊은 뜻을 드러냅니다. 예수님은 제삼시, 곧 오전 9시 무렵 십자가에 못박히셨고, 제구시, 곧 오후 3시 무렵 큰 소리를 지르시고 운명하셨습니다. 매일 아침과 저녁 드리던 어린양은 장차 오실 그리스도를 가리키고 있었고, 예수님은 우리를 위해 친히 희생제물이 되심으로 그 실체를 이루셨습니다.
>
> 그래서 신약의 기도 시간은 단순한 습관이 아닙니다. 우리는 사람의 공로가 아니라, 우리를 위해 희생제물이 되신 그리스도를 의지해 하나님께 나아갑니다.

Quote blocks should include Mark 15:25 and Mark 15:33-37 in 개역한글. The exact verse text should be verified during implementation before insertion.

## Illustration Requirements

Add one classical crucifixion painting.

Asset requirements:

- Store as `public/art/crucifixion.jpg`.
- Use a public-domain or otherwise usable classical artwork source.
- Prefer a solemn, clear crucifixion image centered on Christ, visually compatible with the existing art.
- Avoid an image that is overly graphic, too dark to read on mobile, or visually cluttered.
- Include an alt text such as: `십자가에 못박히신 예수님`.
- Include a caption with artwork title, artist, and approximate year.

Default candidate: Diego Velazquez, `Christ Crucified`, circa 1632, if a usable source image is available during implementation.

## UI And Styling

Use the existing `figure.art` markup and CSS. No new layout component is required unless the selected image exposes a real rendering problem.

The section should remain readable on mobile and desktop:

- Text should stay in the existing single-column reading flow.
- The crucifixion image should be lazy-loaded.
- Width and height attributes should match the downloaded image's aspect ratio.
- The section should not introduce decorative cards or new visual grammar.

## Data Flow

No API, Worker, KV, push notification, schedule, or admin behavior changes are required.

This is a static content and asset update only.

## Error Handling

If the final chosen image cannot be downloaded or has unclear usage rights, use another public-domain classical crucifixion artwork. Do not ship a broken image path.

If exact 개역한글 wording cannot be verified from a trusted source during implementation, pause and report the blocker rather than paraphrasing inside a scripture quote block.

## Testing And Verification

Implementation should verify:

- `public/index.html` contains the new section in the approved location.
- `public/art/crucifixion.jpg` exists and renders through the existing `figure.art` pattern.
- The text does not claim "Jesus prayed at the prayer time."
- `bun run test` passes, confirming the static content update did not disturb Worker behavior.
- A local browser check confirms the new image and text read correctly on mobile and desktop widths.

## Out Of Scope

- Changing notification times.
- Changing season logic.
- Adding new pages or routes.
- Adding a custom generated illustration.
- Rewriting the rest of the "상번제란?" page.
- Deploying to production.
