Looked at last on 2026-12-26: vetmock phone light plum webkit; vetmock tablet-mini light chromium; vca phone-side light chromium; ai phone-wide dark webkit; research tablet-side dark firefox.

One night opens each site in another size, theme, look and engine (`nightRounds` in `scripts/lib/screens.mjs`). This issue is rewritten every night and holds nothing up. A finding leaves it once the same screen no longer has it.

## New (15)

- **vetmock atlas** (phone light plum webkit), since 2026-12-26: overlap, control over control by 56x6 px
  `input` "ลอกชั้น" [picture]({base}/vetmock-phone-light-plum-webkit-atlas.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=plum --engine=webkit --only==atlas --scan --build`
- **vetmock atlas** (phone light plum webkit), since 2026-12-26: clipped, Thai marks cut by the line box (ink 3 px past the font box, past the clipping edge)
  `strong` "สุนัขทั้งตัวและอวัยวะ" [picture]({base}/vetmock-phone-light-plum-webkit-atlas.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=plum --engine=webkit --only==atlas --scan --build`
- **vetmock atlas** (phone light plum webkit), since 2026-12-26: target, 73x40 px, under 44
  `button` "สำรวจ" [picture]({base}/vetmock-phone-light-plum-webkit-atlas.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=plum --engine=webkit --only==atlas --scan --build`
- **vetmock atlas** (phone light plum webkit), since 2026-12-26: target, 348x32 px, under 44
  `input` "ลอกชั้น" [picture]({base}/vetmock-phone-light-plum-webkit-atlas.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=plum --engine=webkit --only==atlas --scan --build`
- **vetmock lab** (phone light plum webkit), since 2026-12-26: contrast, 2.35:1, needs 4.5:1 (#5c4f3d on #141210, 14px)
  `span.vmx-bottom-nav-label` "หน้าแรก" [picture]({base}/vetmock-phone-light-plum-webkit-lab.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=plum --engine=webkit --only==lab --scan --build`
- **vetmock mochi** (phone light plum webkit), since 2026-12-26: contrast, 1.19:1, needs 4.5:1 (#5c4f3d on #7d4a7d, 14px)
  `span.vmx-bottom-nav-label` "โหมดสอบ" [picture]({base}/vetmock-phone-light-plum-webkit-mochi.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=plum --engine=webkit --only==mochi --scan --build`
- **vetmock wiki-article** (phone light plum webkit), since 2026-12-26: overlap, text over control by 44x4 px
  `p.vw-work-rest` "WOAH. Terrestrial Manual, Chapter 3.1.18 — Rabies. 2023." [picture]({base}/vetmock-phone-light-plum-webkit-wiki-article.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=plum --engine=webkit --only==wiki-article --scan --build`
- **vetmock wiki-article** (phone light plum webkit), since 2026-12-26: target, 41x44 px, under 44
  `button.vmx-conflict-more` "อ่านต่อ" [picture]({base}/vetmock-phone-light-plum-webkit-wiki-article.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=plum --engine=webkit --only==wiki-article --scan --build`
- **vetmock account-settings** (phone light text-200 webkit), since 2026-12-25: overlap, picture drawn over text by 11x12 px
  `svg` [picture]({base}/vetmock-phone-light-text-200-webkit-account-settings.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=text-200 --engine=webkit --only==account-settings --scan --build`
- **vetmock contribute** (phone light text-200 webkit), since 2026-12-25: target, 76x38 px, under 44
  `button` "ปรนัย" [picture]({base}/vetmock-phone-light-text-200-webkit-contribute.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=text-200 --engine=webkit --only==contribute --scan --build`
- **vetmock pinboard** (phone light text-200 webkit), since 2026-12-25: contrast, 1.00:1, needs 4.5:1 (#2b2419 on #2b2419, 14px)
  `span` "กระดานทบทวน" [picture]({base}/vetmock-phone-light-text-200-webkit-pinboard.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=text-200 --engine=webkit --only==pinboard --scan --build`
- **vetmock reading-checklist** (phone light text-200 webkit), since 2026-12-25: contrast, 4.32:1, needs 4.5:1 (#355a39 on #c0c0c0, 14px)
  `button` "ติ๊กว่าอ่านแล้วทั้งวิชา" [picture]({base}/vetmock-phone-light-text-200-webkit-reading-checklist.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=text-200 --engine=webkit --only==reading-checklist --scan --build`
- **vetmock knowledge** (phone dark forest webkit), since 2026-12-24: contrast, 1.47:1, needs 4.5:1 (#b8a890 on #d5cdb9, 14px)
  `span.vmx-bottom-nav-label` "ฝึกข้อสอบ" [picture]({base}/vetmock-phone-dark-forest-webkit-knowledge.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=dark --look=forest --engine=webkit --only==knowledge --scan --build`
- **vetmock knowledge** (phone dark forest webkit), since 2026-12-24: contrast, 1.28:1, needs 4.5:1 (#f0e6d2 on #d5cdb9, 14px)
  `span` "VetWiki" [picture]({base}/vetmock-phone-dark-forest-webkit-knowledge.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=dark --look=forest --engine=webkit --only==knowledge --scan --build`
- **vetmock landing** (phone dark forest webkit), since 2026-12-24: overflow-x, a scroller for up and down also scrolls 778px sideways
  `ul.lp-screens` "หน้าแรก นับถอยหลังถึงวันสอบ แล้วแนะนำหนึ่งอย่างที่ควรทำวันนี" [picture]({base}/vetmock-phone-dark-forest-webkit-landing.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=dark --look=forest --engine=webkit --only==landing --scan --build`

Known since the first look at each size: 201 (vetmock 21, vca 70, ai 3, research 107), listed in [ledger.json]({base}/ledger.json).
