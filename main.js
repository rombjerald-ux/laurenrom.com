(function () {
  var companyLinks = Array.prototype.slice.call(document.querySelectorAll(".co"));
  var helloBtn = document.querySelector(".hello");
  var helloCard = document.getElementById("hello-card");
  var copyBtn = document.querySelector(".copy");
  var copyStatus = document.getElementById("copy-status");
  var sheet = document.querySelector(".sheet");
  var email = "rom.j.lauren@gmail.com";

  if (!helloBtn || !helloCard || !sheet) return;

  var active = null;
  var hideTimer = 0;
  var showTimer = 0;
  var copyTimer = 0;
  var pointerKind = "mouse";
  var pointerX = 0;
  var pointerY = 0;
  var PREVIEW_WIDTH = 460;
  var backdrop = document.getElementById("preview-backdrop");
  var sheetMode = window.matchMedia("(max-width: 700px)");
  var sheetActive = null;
  var lockedScrollY = 0;

  function isSheetMode() {
    return sheetMode.matches;
  }

  function lockScroll() {
    lockedScrollY = window.scrollY || window.pageYOffset || 0;
    document.body.classList.add("sheet-locked");
    document.body.style.position = "fixed";
    document.body.style.top = -lockedScrollY + "px";
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
  }

  function unlockScroll() {
    document.body.classList.remove("sheet-locked");
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    window.scrollTo(0, lockedScrollY);
  }

  function sheetFocusables(preview) {
    return Array.prototype.slice.call(preview.querySelectorAll("a, button")).filter(function (el) {
      return !el.disabled && el.tabIndex !== -1 && el.offsetParent !== null;
    });
  }

  function openSheet(link) {
    var preview = document.getElementById(link.getAttribute("data-preview"));
    if (!preview) return;
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    if (helloOpen()) closeHello(false);
    if (active) closePreview();
    if (sheetActive && sheetActive.preview !== preview) closeSheet(false);
    if (sheetActive) return;
    preview.style.left = "";
    preview.style.top = "";
    preview.style.width = "";
    preview.style.transform = "";
    preview.classList.remove("is-dragging");
    setInert(preview, false);
    preview.setAttribute("role", "dialog");
    preview.setAttribute("aria-modal", "true");
    var kicker = preview.querySelector(".kicker");
    if (kicker) {
      if (!kicker.id) kicker.id = preview.id + "-title";
      preview.setAttribute("aria-labelledby", kicker.id);
    }
    preview.setAttribute("aria-hidden", "false");
    link.setAttribute("aria-expanded", "true");
    link.setAttribute("aria-haspopup", "dialog");
    var inner = preview.querySelector(".preview-link");
    if (inner) inner.setAttribute("tabindex", "0");
    lockScroll();
    // force reflow so the slide-up transition runs
    void preview.offsetHeight;
    preview.classList.add("is-open");
    if (backdrop) backdrop.classList.add("is-open");
    sheetActive = { link: link, preview: preview };
    var closeBtn = preview.querySelector(".sheet-close");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeSheet(returnFocus) {
    if (!sheetActive) return;
    var preview = sheetActive.preview;
    var link = sheetActive.link;
    sheetActive = null;
    preview.classList.remove("is-open", "is-dragging");
    preview.style.transform = "";
    preview.setAttribute("aria-hidden", "true");
    setInert(preview, true);
    link.setAttribute("aria-expanded", "false");
    var innerLink = preview.querySelector(".preview-link");
    if (innerLink) innerLink.setAttribute("tabindex", "-1");
    if (backdrop) backdrop.classList.remove("is-open");
    unlockScroll();
    if (returnFocus !== false) link.focus({ preventScroll: true });
  }

  function setInert(el, value) {
    try {
      el.inert = value;
    } catch (err) {
      /* Older browsers ignore inert; visibility and pointer-events cover them. */
    }
  }

  function closePreview() {
    if (sheetActive) closeSheet(false);
    if (!active) return;
    active.preview.classList.remove("is-open");
    active.preview.setAttribute("aria-hidden", "true");
    setInert(active.preview, true);
    active.link.classList.remove("is-open");
    active.link.setAttribute("aria-expanded", "false");
    active = null;
  }

  function pointerOverPreviewOrLink() {
    if (!active) return false;
    var el = document.elementFromPoint(pointerX, pointerY);
    if (!el) return false;
    return active.preview.contains(el) || active.link.contains(el);
  }

  function scheduleHide(link) {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      if (!active || active.link !== link) return;
      if (pointerOverPreviewOrLink()) return;
      closePreview();
    }, 140);
  }

  function place(card, left, top) {
    card.style.left = Math.round(left) + "px";
    card.style.top = Math.round(top) + "px";
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function positionPreview(anchor, card) {
    var margin = 12;
    var rect = anchor.getBoundingClientRect();
    var width = Math.min(PREVIEW_WIDTH, window.innerWidth - margin * 2);
    card.style.width = width + "px";
    card.style.maxHeight = "";
    card.classList.remove("is-side", "is-left", "is-above");
    card.style.removeProperty("--bridge");

    var height = card.offsetHeight;
    var left = rect.left + rect.width / 2 - width / 2;
    var top = rect.top + rect.height / 2 - height / 2;

    left = clamp(left, margin, window.innerWidth - margin - width);
    top = clamp(top, margin, Math.max(margin, window.innerHeight - margin - height));

    if (height > window.innerHeight - margin * 2) {
      card.style.maxHeight = Math.floor(window.innerHeight - margin * 2) + "px";
      height = card.offsetHeight;
      top = margin;
    }

    place(card, left, top);
  }

  function positionHello(anchor, card, preferred) {
    var margin = 16;
    var gap = 28;
    var rect = anchor.getBoundingClientRect();
    var sheetRect = sheet.getBoundingClientRect();
    var spaceRight = window.innerWidth - sheetRect.right - gap - margin;
    var spaceLeft = sheetRect.left - gap - margin;
    var width;
    var left;
    var top;
    var above = false;
    card.style.maxHeight = "";

    if (spaceRight >= 230 || spaceLeft >= 230) {
      var onRight = spaceRight >= spaceLeft && spaceRight >= 230;
      if (onRight) {
        width = Math.min(preferred, spaceRight);
        left = sheetRect.right + gap;
      } else {
        width = Math.min(preferred, spaceLeft);
        left = sheetRect.left - gap - width;
      }
      card.style.width = width + "px";
      card.style.setProperty("--bridge", gap + "px");
      var height = card.offsetHeight;
      top = rect.top + rect.height / 2 - height / 2;
      if (top < margin) top = margin;
      if (top + height > window.innerHeight - margin) {
        top = Math.max(margin, window.innerHeight - margin - height);
      }
      card.classList.add("is-side");
      card.classList.toggle("is-left", !onRight);
      card.classList.remove("is-above");
      place(card, left, top);
      return;
    }

    card.classList.remove("is-side", "is-left");
    card.style.removeProperty("--bridge");

    var ledeRect = document.querySelector(".lede").getBoundingClientRect();
    var mastRect = document.querySelector(".mast").getBoundingClientRect();
    width = Math.min(preferred, sheetRect.width, window.innerWidth - margin * 2);
    left = Math.max(margin, sheetRect.left);
    card.style.width = width + "px";
    var stackedHeight = card.offsetHeight;
    var spaceBelow = window.innerHeight - margin - (ledeRect.bottom + 12);

    if (spaceBelow >= 120) {
      top = ledeRect.bottom + 12;
      if (stackedHeight > spaceBelow) card.style.maxHeight = Math.floor(spaceBelow) + "px";
    } else {
      var maxH = Math.min(stackedHeight, window.innerHeight - mastRect.bottom - margin - 24);
      if (maxH < 120) maxH = Math.min(stackedHeight, window.innerHeight - margin * 2);
      card.style.maxHeight = Math.floor(maxH) + "px";
      stackedHeight = Math.min(stackedHeight, maxH);
      top = window.innerHeight - margin - stackedHeight;
      if (top < rect.bottom && top + stackedHeight > rect.top) {
        var aboveTop = rect.top - 10 - stackedHeight;
        if (aboveTop >= mastRect.bottom + 8) {
          top = aboveTop;
          above = true;
        }
      }
      if (top < mastRect.bottom + 8) top = mastRect.bottom + 8;
    }

    card.classList.toggle("is-above", above);
    place(card, left, top);
  }

  function openPreview(link) {
    if (isSheetMode()) return;
    var preview = document.getElementById(link.getAttribute("data-preview"));
    if (!preview) return;
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    if (helloBtn.getAttribute("aria-expanded") === "true") closeHello(false);
    if (active && active.link !== link) closePreview();
    setInert(preview, false);
    preview.setAttribute("aria-hidden", "true");
    positionPreview(link, preview);
    preview.classList.add("is-open");
    link.classList.add("is-open");
    link.setAttribute("aria-expanded", "true");
    active = { link: link, preview: preview };
  }

  function queueShow(link) {
    clearTimeout(hideTimer);
    clearTimeout(showTimer);
    showTimer = setTimeout(function () {
      openPreview(link);
    }, 60);
  }

  function helloOpen() {
    return helloBtn.getAttribute("aria-expanded") === "true";
  }

  function focusableInHello() {
    return Array.prototype.slice.call(
      helloCard.querySelectorAll("a, button")
    ).filter(function (el) {
      return !el.disabled && el.tabIndex !== -1;
    });
  }

  function openHello() {
    clearTimeout(showTimer);
    closePreview();
    setInert(helloCard, false);
    helloCard.setAttribute("aria-hidden", "false");
    helloBtn.setAttribute("aria-expanded", "true");
    positionHello(helloBtn, helloCard, 384);
    helloCard.classList.add("is-open");
    var items = focusableInHello();
    if (items[0]) items[0].focus();
  }

  function closeHello(returnFocus) {
    if (!helloOpen()) return;
    helloCard.classList.remove("is-open");
    helloCard.setAttribute("aria-hidden", "true");
    setInert(helloCard, true);
    helloBtn.setAttribute("aria-expanded", "false");
    if (returnFocus) helloBtn.focus();
  }

  function reposition() {
    if (sheetActive) return;
    if (active) positionPreview(active.link, active.preview);
    if (helloOpen()) positionHello(helloBtn, helloCard, 384);
  }

  document.addEventListener(
    "pointermove",
    function (event) {
      pointerX = event.clientX;
      pointerY = event.clientY;
    },
    { passive: true }
  );

  companyLinks.forEach(function (link) {
    link.addEventListener("pointerenter", function (event) {
      pointerKind = event.pointerType || pointerKind;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (isSheetMode()) return;
      if (event.pointerType === "touch") return;
      queueShow(link);
    });

    link.addEventListener("pointerleave", function (event) {
      if (event.pointerType === "touch") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      clearTimeout(showTimer);
      var next = event.relatedTarget;
      if (active && active.link === link && next && active.preview.contains(next)) {
        clearTimeout(hideTimer);
        return;
      }
      scheduleHide(link);
    });

    link.addEventListener("focus", function () {
      if (isSheetMode()) return;
      requestAnimationFrame(function () {
        if (link.matches(":focus-visible")) {
          clearTimeout(hideTimer);
          openPreview(link);
        }
      });
    });

    link.addEventListener("blur", function () {
      scheduleHide(link);
    });

    link.addEventListener("pointerdown", function (event) {
      pointerKind = event.pointerType || pointerKind;
      pointerX = event.clientX;
      pointerY = event.clientY;
    });

    link.addEventListener("click", function (event) {
      if (isSheetMode()) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openSheet(link);
        return;
      }
      if (event.detail === 0) return;
      var touch =
        pointerKind === "touch" ||
        (window.matchMedia("(hover: none)").matches && event.detail > 0);
      if (touch && link.getAttribute("aria-expanded") !== "true") {
        event.preventDefault();
        clearTimeout(hideTimer);
        openPreview(link);
      }
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll(".preview"), function (preview) {
    preview.addEventListener("pointerenter", function (event) {
      pointerX = event.clientX;
      pointerY = event.clientY;
      clearTimeout(hideTimer);
      clearTimeout(showTimer);
    });
    preview.addEventListener("pointerleave", function (event) {
      if (event.pointerType === "touch") return;
      if (!active || active.preview !== preview) return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      var next = event.relatedTarget;
      if (next && (active.link.contains(next) || preview.contains(next))) {
        clearTimeout(hideTimer);
        return;
      }
      scheduleHide(active.link);
    });
  });

  helloBtn.addEventListener("click", function () {
    if (helloOpen()) closeHello(false);
    else openHello();
  });

  helloCard.addEventListener("keydown", function (event) {
    if (event.key !== "Tab") return;
    var items = focusableInHello();
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      function markCopied() {
        copyBtn.textContent = "Copied";
        copyBtn.classList.add("is-copied");
        copyBtn.setAttribute("aria-label", "Email copied");
        if (copyStatus) copyStatus.textContent = "Email copied";
        clearTimeout(copyTimer);
        copyTimer = setTimeout(function () {
          copyBtn.textContent = "Copy";
          copyBtn.classList.remove("is-copied");
          copyBtn.setAttribute("aria-label", "Copy email address");
        }, 1800);
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(markCopied).catch(function () {
          fallbackCopy();
        });
      } else {
        fallbackCopy();
      }

      function fallbackCopy() {
        var field = document.createElement("textarea");
        field.value = email;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.left = "-9999px";
        document.body.appendChild(field);
        field.select();
        try {
          document.execCommand("copy");
          markCopied();
        } catch (err) {
          if (copyStatus) copyStatus.textContent = email;
        }
        field.remove();
      }
    });
  }

  if (backdrop) {
    backdrop.addEventListener("click", function () {
      closeSheet(true);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll(".preview .sheet-close"), function (btn) {
    btn.addEventListener("click", function () {
      closeSheet(true);
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll(".preview"), function (preview) {
    var startY = 0;
    var startT = 0;
    var dy = 0;
    var dragging = false;
    preview.addEventListener(
      "touchstart",
      function (event) {
        if (!sheetActive || sheetActive.preview !== preview || event.touches.length !== 1) return;
        if (event.target.closest && event.target.closest(".sheet-close")) return;
        var onBar = event.target.closest && event.target.closest(".sheet-bar");
        if (!onBar && preview.scrollTop > 0) return;
        startY = event.touches[0].clientY;
        startT = Date.now();
        dy = 0;
        dragging = true;
      },
      { passive: true }
    );
    preview.addEventListener(
      "touchmove",
      function (event) {
        if (!dragging) return;
        dy = event.touches[0].clientY - startY;
        if (dy > 0) {
          if (event.cancelable) event.preventDefault();
          preview.classList.add("is-dragging");
          preview.style.transform = "translateY(" + Math.round(dy) + "px)";
        }
      },
      { passive: false }
    );
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      preview.classList.remove("is-dragging");
      var velocity = dy / Math.max(1, Date.now() - startT);
      if (dy > 90 || (dy > 30 && velocity > 0.5)) {
        preview.style.transform = "";
        closeSheet(true);
      } else {
        preview.style.transform = "";
      }
      dy = 0;
    }
    preview.addEventListener("touchend", endDrag);
    preview.addEventListener("touchcancel", endDrag);

    preview.addEventListener("keydown", function (event) {
      if (event.key !== "Tab" || !sheetActive || sheetActive.preview !== preview) return;
      var items = sheetFocusables(preview);
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  });

  function onSheetModeChange() {
    if (isSheetMode()) {
      if (active) closePreview();
    } else {
      if (sheetActive) closeSheet(false);
      companyLinks.forEach(function (link) {
        link.removeAttribute("aria-haspopup");
      });
    }
  }
  if (sheetMode.addEventListener) sheetMode.addEventListener("change", onSheetModeChange);
  else if (sheetMode.addListener) sheetMode.addListener(onSheetModeChange);

  document.addEventListener("pointerdown", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (sheetActive) return;
    if (active && !target.closest(".preview") && !target.closest(".co")) closePreview();
    if (helloOpen() && !target.closest(".hello-card") && !target.closest(".hello")) closeHello(false);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (sheetActive) {
      closeSheet(true);
      return;
    }
    if (helloOpen()) {
      closeHello(true);
      return;
    }
    if (active) {
      var link = active.link;
      closePreview();
      link.focus();
    }
  });

  window.addEventListener("resize", reposition);
  window.addEventListener("scroll", reposition, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", reposition);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(reposition);
})();
