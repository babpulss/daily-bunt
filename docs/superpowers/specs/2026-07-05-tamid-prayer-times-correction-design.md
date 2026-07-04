# Tamid Prayer Times Correction Design

Date: 2026-07-05
Status: Design approved, implementation not started

## Goal

Correct the "상번제란?" content so the New Testament prayer-time examples align with the Tamid hours: the third hour and the ninth hour.

The current page treats Peter's rooftop vision at the sixth hour as part of the same fixed prayer-time rhythm. That should be removed because the sixth hour is not one of the Tamid prayer hours used by this app.

The correction should also add the missing third-hour New Testament example from Pentecost, where the Holy Spirit was given around the third hour.

## Source Basis

Use the user's provided reference as the content standard:

- https://churchofgod.wiki/상번제

The relevant points are:

- The morning Tamid was offered around the Jewish third hour, approximately 9:00 AM.
- The afternoon Tamid was offered around the Jewish ninth hour, approximately 3:00 PM.
- Jesus was crucified at the third hour and died at the ninth hour.
- New Testament prayer and blessing examples should point to the third and ninth hours, not the sixth hour.
- Cornelius is a ninth-hour prayer example.
- Pentecost is a third-hour blessing example.

## Current Context

The app is a static PWA served by Cloudflare Workers. The relevant explanatory content lives in `public/i18n.js` as `ABOUT_SECTIONS.ko` and `ABOUT_SECTIONS.en`.

The current Korean content includes:

- Peter and John going to the temple at the ninth hour.
- Cornelius praying at the ninth hour.
- Peter's rooftop vision at the sixth hour.

The current English content mirrors the same sequence.

The sixth-hour Peter section includes:

- One explanatory paragraph.
- One Acts 10:9-16 quote.
- One figure using `/art/fetti-vision.jpg`.

## Content Changes

Remove the Peter rooftop vision section from both Korean and English content:

- Delete the explanatory paragraph that frames Peter's sixth-hour rooftop prayer as part of the fixed prayer rhythm.
- Delete the Acts 10:9-16 quote block.
- Delete the `/art/fetti-vision.jpg` figure from the about page sequence.

Keep the existing ninth-hour examples:

- Acts 3:1: Peter and John going to the temple at the ninth hour.
- Acts 10:3 or Acts 10:30: Cornelius praying at the ninth hour.

Add a third-hour Pentecost example after the crucifixion section and before or near the other New Testament examples:

- Korean: explain that on Pentecost, the promised Holy Spirit was given at the third hour, showing a New Testament blessing connected to the Tamid prayer time.
- English: mirror the same meaning.
- Include an Acts 2:1-15 quote or concise quote excerpt that includes the third-hour reference.

The final New Testament flow should be:

1. Christ fulfills the Tamid sacrifice at the third and ninth hours.
2. The Holy Spirit blessing at Pentecost is connected with the third hour.
3. Peter and John go to the temple at the ninth-hour prayer time.
4. Cornelius prays at the ninth hour.
5. The closing paragraph says believers pause twice each day at the third and ninth hour pattern.

## Wording Constraints

Avoid these implications:

- Peter's sixth-hour rooftop vision was a Tamid prayer-time example.
- The sixth hour is one of the app's daily prayer times.
- Cornelius and Peter were praying at the same Tamid prayer time in Acts 10.

Use clear wording that says the New Testament examples align with the third and ninth hours.

Do not add new claims about Jesus praying at the prayer time. The existing approved focus remains that Christ became the true sacrifice.

## Assets

No new image is required.

The unused `/art/fetti-vision.jpg` file may remain in `public/art/` unless a later cleanup task explicitly removes unused assets. This correction is about content accuracy, not asset cleanup.

## Data Flow

No API, Worker, KV, push notification, schedule, manifest, or admin behavior changes are required.

This is a static content update only.

## Testing And Verification

Update `test/content.test.ts` to verify:

- Korean and English about content no longer include the Peter sixth-hour rooftop vision section.
- The serialized about content no longer includes `사도행전 10:9-16`, `Acts 10:9-16`, or `/art/fetti-vision.jpg`.
- The Korean and English about content includes Acts 2 and the third-hour Pentecost reference.
- The remaining ninth-hour examples for Peter and John and Cornelius still exist.
- Existing crucifixion/Tamid tests continue to pass.

Run:

```bash
bun run test
```

If a browser check is performed, verify that the "상번제란?" page still reads naturally in Korean and English after the Peter vision section is removed.

## Out Of Scope

- Changing notification times.
- Changing summer/winter season logic.
- Rewriting the full "상번제란?" article.
- Adding new images.
- Removing unused image files.
- Deploying to production.
