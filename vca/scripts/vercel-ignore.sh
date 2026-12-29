#!/bin/sh
# Vercel's Ignored Build Step for the VCA project (vercel.json ignoreCommand, which Vercel caps at
# 256 characters). Exit 0 skips the build, anything else builds. Runs from vca/.
# Production only, as the main project: every preview is a billable build.
[ "$VERCEL_ENV" = production ] || exit 0
# The project's first build has nothing to compare against.
[ -n "$VERCEL_GIT_PREVIOUS_SHA" ] || exit 1
# A redeploy of the same commit is on purpose (an environment variable changed): build it.
[ "$VERCEL_GIT_PREVIOUS_SHA" = "$VERCEL_GIT_COMMIT_SHA" ] && exit 1
# Build when the site changed, or the bank, figures, family list and question links it reads from
# the main app. The second list is what a VetMock release touches and this site never reads: 30 of
# its 59 builds from 26 to 28 December 2026 had nothing else in them. A git error (the previous
# deploy outside the shallow clone) builds instead of failing the deploy.
git diff --quiet "$VERCEL_GIT_PREVIOUS_SHA" HEAD -- . ../src/data ../public ../src/lib/family ../src/lib/zoom ../src/lib/crisp ../src/hooks/useZoom.js ../src/lib/question-metadata.js \
  ../src/lib/option-shuffle.js ../src/lib/reason-lines.js ../src/lib/richtext.jsx ../src/lib/content-lang.js ../src/lib/thai-keep.js \
  ../src/lib/stored-json.js ../src/lib/share-link.js ../src/lib/clipboard.js ../src/lib/custom-question-ids.js \
  ':!*.md' ':!tests' ':!../src/data/changelog' ':!../src/data/ui-en.js' ':!../src/data/question-en' ':!../src/data/how-to.js' \
  ':!../src/data/occlusion-sample.js' ':!../public/blog' ':!../public/sitemap.xml' || exit 1
exit 0
