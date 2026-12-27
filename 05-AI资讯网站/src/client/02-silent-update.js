/* ==========================================================================
   02-silent-update.js — Silent build self-check (/web-version.json)
   Only shows a refresh pill after a new build is live; no version stamp is displayed.
   ========================================================================== */

(function () {
  "use strict";

  var currentBuild = document.documentElement.getAttribute("data-build-id") || "";
  var updatePill = document.getElementById("site-update-pill");

  function checkRemoteVersion() {
    if (!currentBuild || !updatePill || document.visibilityState === "hidden") return;
    fetch("/web-version.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        if (data && data.schema === 1 && typeof data.build === "string" && data.build !== currentBuild) {
          updatePill.hidden = false;
        }
      })
      .catch(function () {});
  }

  if (updatePill) {
    updatePill.addEventListener("click", function () {
      window.location.reload();
    });
    setTimeout(checkRemoteVersion, 15000);
    setInterval(checkRemoteVersion, 180000);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") checkRemoteVersion();
    });
  }
})();
