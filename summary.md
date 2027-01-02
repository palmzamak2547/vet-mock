Looked at last on 2027-01-02: vetmock tablet-mini light text-200 chromium; vetmock phone-wide light ocean webkit; vca phone light webkit; ai desktop light chromium; research phone dark webkit.

One night opens each site in another size, theme, look and engine (`nightRounds` in `scripts/lib/screens.mjs`). This issue is rewritten every night and holds nothing up. A finding leaves it once the same screen no longer has it.

## New (84)

- **vca question** (phone light webkit), since 2027-01-02: contrast, 3.15:1, needs 4.5:1 (#7e87b5 on #1c3192, 15px)
  `span.countdown-k` "สอบรอบ 2/2569" [picture]({base}/vca-phone-light-plain-webkit-question.png)
  `npm run screens -- --site=vca --size=phone --scheme=light --look=plain --engine=webkit --only==question --scan --build`
- **vetmock blog** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, control over control by 29x3 px
  `a.skip` "ข้ามไปเนื้อหา" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-blog.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==blog --scan --build`
- **vetmock blog-about** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, control over control by 29x3 px
  `a.skip` "ข้ามไปเนื้อหา" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-blog-about.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==blog-about --scan --build`
- **vetmock blog-clip** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, control over control by 29x3 px
  `a.skip` "ข้ามไปเนื้อหา" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-blog-clip.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==blog-clip --scan --build`
- **vetmock blog-review** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, control over control by 29x3 px
  `a.skip` "ข้ามไปเนื้อหา" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-blog-review.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==blog-review --scan --build`
- **vetmock dashboard** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, text over text by 29x3 px
  `span.vmx-week-letter` "อา" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-dashboard.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==dashboard --scan --build`
- **vetmock dashboard** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, control over text by 18x34 px
  `button.vmx-btn.vmx-btn-primary` "ทำข้อที่อ่อน" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-dashboard.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==dashboard --scan --build`
- **vetmock dashboard** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, text over text by 5x32 px
  `button.vmx-btn.vmx-btn-ghost` "ทำข้อที่บันทึก (17)" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-dashboard.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==dashboard --scan --build`
- **vetmock home** (tablet-mini light text-200 chromium), since 2027-01-02: clipped, two lines of Thai 1.29 of the letters' size apart, 1.4 needed
  `span` "ทบทวนข้อที่ตอบผิด" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-home.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==home --scan --build`
- **vetmock image-occlusion** (tablet-mini light text-200 chromium), since 2027-01-02: target, 40x93 px, under 44
  `button.vmx-occ-box` "3" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-image-occlusion.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==image-occlusion --scan --build`
- **vetmock knowledge** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, control over text by 30x22 px
  `a` "Atlas สามมิติ 8 ตัวอย่าง" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-knowledge.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==knowledge --scan --build`
- **vetmock knowledge** (tablet-mini light text-200 chromium), since 2027-01-02: overlap, text over control by 17x3 px
  `span.vw-spine-count` "8" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-knowledge.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==knowledge --scan --build`
- **vetmock phase-wrapped** (tablet-mini light text-200 chromium), since 2027-01-02: clipped, two lines of Thai 1.33 of the letters' size apart, 1.4 needed
  `button.vmx-btn.vmx-btn-ghost` "คัดลอกข้อความ" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-phase-wrapped.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==phase-wrapped --scan --build`
- **vetmock words** (tablet-mini light text-200 chromium), since 2027-01-02: off-screen, 45 px under a fixed bar at the top with no scroll left to free it
  `button.vmx-logo.vmx-logo-btn.vmx-sidebar-brand` "VetMock" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-words.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==words --scan --build`
- **vetmock blog** (phone-small dark forest firefox), since 2027-01-01: target, 28x44 px, under 44
  `a.brand` "VetMock" [picture]({base}/vetmock-phone-small-dark-forest-firefox-blog.png)
  `npm run screens -- --site=vetmock --size=phone-small --scheme=dark --look=forest --engine=firefox --only==blog --scan --build`
- **vetmock blog-about** (phone-small dark forest firefox), since 2027-01-01: target, 28x44 px, under 44
  `a.brand` "VetMock" [picture]({base}/vetmock-phone-small-dark-forest-firefox-blog-about.png)
  `npm run screens -- --site=vetmock --size=phone-small --scheme=dark --look=forest --engine=firefox --only==blog-about --scan --build`
- **vetmock blog-clip** (phone-small dark forest firefox), since 2027-01-01: target, 28x44 px, under 44
  `a.brand` "VetMock" [picture]({base}/vetmock-phone-small-dark-forest-firefox-blog-clip.png)
  `npm run screens -- --site=vetmock --size=phone-small --scheme=dark --look=forest --engine=firefox --only==blog-clip --scan --build`
- **vetmock blog-review** (phone-small dark forest firefox), since 2027-01-01: target, 28x44 px, under 44
  `a.brand` "VetMock" [picture]({base}/vetmock-phone-small-dark-forest-firefox-blog-review.png)
  `npm run screens -- --site=vetmock --size=phone-small --scheme=dark --look=forest --engine=firefox --only==blog-review --scan --build`
- **vetmock image-occlusion** (phone-small dark forest firefox), since 2027-01-01: target, 28x64 px, under 44
  `button.vmx-occ-box` "2" [picture]({base}/vetmock-phone-small-dark-forest-firefox-image-occlusion.png)
  `npm run screens -- --site=vetmock --size=phone-small --scheme=dark --look=forest --engine=firefox --only==image-occlusion --scan --build`
- **vetmock landing** (phone light christmas webkit), since 2027-01-01: clipped, a line of text cut by a box around it
  `span.lp-w-in` "ซ้อม" [picture]({base}/vetmock-phone-light-christmas-webkit-landing.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=light --look=christmas --engine=webkit --only==landing --scan --build`
- **vetmock schedule** (phone-small dark forest firefox), since 2027-01-01: target, 43x44 px, under 44
  `button.vmx-mcal-day.is-today` "1" [picture]({base}/vetmock-phone-small-dark-forest-firefox-schedule.png)
  `npm run screens -- --site=vetmock --size=phone-small --scheme=dark --look=forest --engine=firefox --only==schedule --scan --build`
- **vetmock schedule** (phone-small dark forest firefox), since 2027-01-01: target, 43x44 px, under 44
  `button.vmx-mcal-day` "2" [picture]({base}/vetmock-phone-small-dark-forest-firefox-schedule.png)
  `npm run screens -- --site=vetmock --size=phone-small --scheme=dark --look=forest --engine=firefox --only==schedule --scan --build`
- **vetmock image-occlusion** (phone dark english webkit), since 2026-12-31: target, 35x70 px, under 44
  `button.vmx-occ-box` "2" [picture]({base}/vetmock-phone-dark-english-webkit-image-occlusion.png)
  `npm run screens -- --site=vetmock --size=phone --scheme=dark --look=english --engine=webkit --only==image-occlusion --scan --build`
- **vca chat** (tablet-side dark firefox), since 2026-12-30: contrast, 2.20:1, needs 4.5:1 (#494b4c on #0c0e10, 17px)
  `span.ch` "c" [picture]({base}/vca-tablet-side-dark-plain-firefox-chat.png)
  `npm run screens -- --site=vca --size=tablet-side --scheme=dark --look=plain --engine=firefox --only==chat --scan --build`
- **vca chat-room** (tablet-side dark firefox), since 2026-12-30: contrast, 2.74:1, needs 4.5:1 (#57595a on #0c0e10, 17px)
  `span.ch` "c" [picture]({base}/vca-tablet-side-dark-plain-firefox-chat-room.png)
  `npm run screens -- --site=vca --size=tablet-side --scheme=dark --look=plain --engine=firefox --only==chat-room --scan --build`
- **vca practice** (tablet-side dark firefox), since 2026-12-30: contrast, 1.14:1, needs 4.5:1 (#1a1c1e on #0c0e10, 17px)
  `span.ch` "c" [picture]({base}/vca-tablet-side-dark-plain-firefox-practice.png)
  `npm run screens -- --site=vca --size=tablet-side --scheme=dark --look=plain --engine=firefox --only==practice --scan --build`
- **vca profile** (tablet-side dark firefox), since 2026-12-30: contrast, 1.37:1, needs 4.5:1 (#292b2d on #0c0e10, 17px)
  `span.ch` "c" [picture]({base}/vca-tablet-side-dark-plain-firefox-profile.png)
  `npm run screens -- --site=vca --size=tablet-side --scheme=dark --look=plain --engine=firefox --only==profile --scan --build`
- **vetmock walk** (tablet-mini light webkit), since 2026-12-29: walk, says "การแปลผล ratio, 95%CI และ confounder ค่า null ของ ratio (p.65) Ratio คืออัตราส่ว", after รายการอ่าน > อ่านแล้ว Epidemiology Application  > เปิดสรุป Measur
  `says "การแปลผล ratio, N%CI และ confounder ค่า null ของ ratio (p.N) Ratio คืออัตร` [picture]({base}/walk-vetmock-1133x687-webkit-2081601-51.png)
  `npm run hunt:walk -- --site=vetmock --size=tablet-mini --engine=webkit --seed=2081601 --walks=1 --secs=600`
- **research landing** (tablet-side dark firefox), since 2026-12-28: overlap, text over text by 28x7 px
  `p.rs-l-rcard-title` "ความชุกของผลบวก ELISA" [picture]({base}/research-tablet-side-dark-plain-firefox-landing.png)
  `npm run screens -- --site=research --size=tablet-side --scheme=dark --look=plain --engine=firefox --only==landing --scan --build`
- **vetmock about** (tablet-mini light text-200 chromium), since 2026-12-28: off-screen, 45 px under a fixed bar at the top with no scroll left to free it
  `button.vmx-logo.vmx-logo-btn.vmx-sidebar-brand` "VetMock" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-about.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==about --scan --build`
- **vetmock account-settings** (tablet-mini light text-200 chromium), since 2026-12-28: clipped, a line of text cut by a box around it
  `span.vmx-face-ready` "🐾" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-account-settings.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==account-settings --scan --build`
- **vetmock account-settings** (tablet-mini light text-200 chromium), since 2026-12-28: off-screen, 45 px under a fixed bar at the top with no scroll left to free it
  `button.vmx-logo.vmx-logo-btn.vmx-sidebar-brand` "VetMock" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-account-settings.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==account-settings --scan --build`
- **vetmock admin** (tablet-mini light text-200 chromium), since 2026-12-28: off-screen, 45 px under a fixed bar at the top with no scroll left to free it
  `button.vmx-logo.vmx-logo-btn.vmx-sidebar-brand` "VetMock" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-admin.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==admin --scan --build`
- **vetmock bench** (tablet-mini light text-200 chromium), since 2026-12-28: off-screen, 45 px under a fixed bar at the top with no scroll left to free it
  `button.vmx-logo.vmx-logo-btn.vmx-sidebar-brand` "VetMock" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-bench.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==bench --scan --build`
- **vetmock connect-apps** (tablet-mini light text-200 chromium), since 2026-12-28: overlap, control over text by 8x19 px
  `button.vmx-chip` "07:00 น." [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-connect-apps.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==connect-apps --scan --build`
- **vetmock connect-apps** (tablet-mini light text-200 chromium), since 2026-12-28: overlap, control over text by 8x17 px
  `button.vmx-chip.active` "00:00 น." [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-connect-apps.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==connect-apps --scan --build`
- **vetmock connect-apps** (tablet-mini light text-200 chromium), since 2026-12-28: off-screen, 45 px under a fixed bar at the top with no scroll left to free it
  `button.vmx-logo.vmx-logo-btn.vmx-sidebar-brand` "VetMock" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-connect-apps.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==connect-apps --scan --build`
- **vetmock contribute** (tablet-mini light text-200 chromium), since 2026-12-28: off-screen, 45 px under a fixed bar at the top with no scroll left to free it
  `button.vmx-logo.vmx-logo-btn.vmx-sidebar-brand` "VetMock" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-contribute.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==contribute --scan --build`
- **vetmock dashboard** (tablet-mini light text-200 chromium), since 2026-12-28: clipped, a line of text cut by a box around it
  `text` [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-dashboard.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==dashboard --scan --build`
- **vetmock dashboard** (tablet-mini light text-200 chromium), since 2026-12-28: off-screen, 45 px under a fixed bar at the top with no scroll left to free it
  `button.vmx-logo.vmx-logo-btn.vmx-sidebar-brand` "VetMock" [picture]({base}/vetmock-tablet-mini-light-text-200-chromium-dashboard.png)
  `npm run screens -- --site=vetmock --size=tablet-mini --scheme=light --look=text-200 --engine=chromium --only==dashboard --scan --build`

and 44 more in `ledger.json`

Known since the first look at each size: 327 (vetmock 16, vca 133, ai 6, research 172), listed in [ledger.json]({base}/ledger.json).
