#!/usr/bin/env bash
# Install one Playwright engine and the system packages it needs on a GitHub runner.
#
#   bash scripts/ci-browser.sh <chromium|webkit|firefox> [--gl]
#
# --gl adds Mesa's software OpenGL, for the runners that draw WebGL without a graphics card.
#
# The browsers themselves were cached before 23 Dec 2026, their system packages were not: a WebKit runner
# downloaded 221 MB from the Ubuntu mirror and spent 61 to 94 s here, seven times a run (GitHub runs of
# 20 to 22 Dec). The packages of a first install are now kept in ~/.cache/vmx-debs, which the workflow
# caches beside ~/.cache/ms-playwright under a key that names the runner image and the Playwright version,
# so what is unpacked is what this image would have downloaded.
#
# The cache is a shortcut and never a requirement. When it is empty, when a package does not install, or
# when the browser does not start afterwards, this installs from the mirrors as before, through
# scripts/ci-apt-mirrors.sh, and leaves the packages for the next run.
set -u
engine="$1"
gl="${2:-}"
debs="${VMX_DEBS_DIR:-$HOME/.cache/vmx-debs}"
archives=/var/cache/apt/archives
here="$(cd "$(dirname "$0")" && pwd)"
log="$(mktemp)"

starts() { # the engine opens a page: the one proof that nothing it needs is missing
  timeout 60 node --input-type=module -e "
    import * as pw from '@playwright/test';
    const browser = await pw['$engine'].launch();
    const page = await browser.newPage();
    await page.setContent('<p>ok</p>');
    if (await page.textContent('p') !== 'ok') process.exit(1);
    await browser.close();" 2>&1 | tail -5
  return "${PIPESTATUS[0]}"
}

if compgen -G "$debs/*.deb" > /dev/null; then
  echo "installing $(ls "$debs"/*.deb | wc -l) cached packages"
  # --auto-deconfigure: some packages replace the version the image came with, and one that breaks its
  # neighbour's old version (libasound2-data) goes in only when both may change together, which apt allows
  # on its own. Without it, on 23 Dec 2026, dpkg refused that one and left every runner half installed.
  if sudo DEBIAN_FRONTEND=noninteractive dpkg --install --auto-deconfigure --refuse-downgrade --skip-same-version "$debs"/*.deb \
      > "$log" 2>&1 \
    && npx playwright install "$engine" && starts; then
    echo "$engine is ready from the cache"
    exit 0
  fi
  tail -20 "$log"
  echo "::warning title=browser cache::the cached packages did not give a working $engine; installing from the mirrors"
  # Whatever the attempt left behind is finished or put back first: apt installs nothing beside a broken package.
  sudo dpkg --configure -a || true
  bash "$here/ci-apt-mirrors.sh" 120 sudo DEBIAN_FRONTEND=noninteractive apt-get install -y --fix-broken || exit 1
fi

# apt keeps what it downloads only when told to on some images, and the image may hold packages of its own.
echo 'APT::Keep-Downloaded-Packages "true";' | sudo tee /etc/apt/apt.conf.d/98-vmx-keep > /dev/null
sudo find "$archives" -maxdepth 1 -name '*.deb' -delete
bash "$here/ci-apt-mirrors.sh" 300 npx playwright install --with-deps "$engine" || exit 1
if [ "$gl" = --gl ]; then
  bash "$here/ci-apt-mirrors.sh" 120 sudo apt-get install -y libgl1-mesa-dri libglx-mesa0 libegl-mesa0 mesa-utils || exit 1
fi
rm -rf "$debs"
mkdir -p "$debs"
sudo find "$archives" -maxdepth 1 -name '*.deb' -exec cp {} "$debs/" \;
sudo chown -R "$(id -u):$(id -g)" "$debs"
echo "kept $(find "$debs" -name '*.deb' | wc -l) packages ($(du -sh "$debs" | cut -f1)) for the next run"
