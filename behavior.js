/*
 * behavior.js — FROZEN. The interaction half of the design system, htmx-v5's
 * OWN copy (2026-09-17).
 *
 * WHY v5 CARRIES ITS OWN FILE. On this template MOTION IS THE MODEL'S: the
 * platform decides nothing about how a page looks or moves. v4's file armed
 * a fixed vocabulary of scroll effects and put one spring on every app —
 * measured, 61 and 64 animated elements on two prod apps, every one the
 * platform's — so this copy starts from v4's and REMOVES those enhancers
 * entirely (not switched off: there is no code path here that can animate
 * for the model). What it provides instead is MECHANISM only, at the
 * bottom of this file: an `app:inview` event on any element carrying
 * data-inview the first time it enters the viewport, an `app:swapped`
 * event on the document after every htmx settle, and the visitor's
 * reduced-motion preference mirrored as html.reduced-motion. Keyframes,
 * transitions, observers and the vendored motion library (still on the
 * page) are the app's to use in public/app.css and public/app.js. Every
 * other enhancer is v4's, byte for byte — a test holds them equal.
 *
 * WHY THIS FILE IS SAFE TO SHIP WHERE v2's WAS NOT
 * htmx-v2 ships this file EMPTY, and the comment there explains why: htmx-mvc's
 * version reached into the app's DOM and injected a mobile navbar, which only
 * worked because design.css carried the matching rules. On a template with no
 * design system only half arrived, and an app shipped with a phantom hamburger
 * standing beside its real sidebar.
 *
 * v3 has the other half — every class this file touches is defined in its
 * stylesheet — and v4 keeps the same arrangement over a Tailwind-compiled
 * design.css, so the rule it follows is narrower and stated once:
 *
 *   THIS FILE NEVER INVENTS UI. It enhances markup the app already wrote. The
 *   only element it creates is the toast container, which has nowhere else
 *   to live and is invisible until something asks for a toast.
 *
 * Everything degrades. Navigation is a checkbox, disclosure is <details>, the
 * modal is <dialog>: with this script removed the app still works, and that is
 * the test any behaviour added here has to pass.
 *
 * WHAT CHANGED FROM v3
 * v3 carried a 55-icon sprite inside this file and injected it into <body> on
 * boot, referenced as <use href="#i-plus">. v4 serves lucide's whole set as an
 * EXTERNAL sprite at /static/icons.svg, so the inline sprite and injectSprite()
 * are gone and an icon is written as
 *     <svg class="icon" aria-hidden="true"><use href="/static/icons.svg#plus"></use></svg>
 * Every symbol in that file carries lucide's own stroke attributes, so a bare
 * <use> renders correctly with no CSS beyond a size. Nothing here hydrates
 * icons; the browser fetches the sprite once and every <use> shares it.
 *
 * DELIVERY
 * The frozen src/lib/assets.ts concatenates this file with the app's own
 * public/app.js and serves both at /static/app.js — the URL every layout
 * already requests. Nothing here needs a markup contract or a script tag.
 * The motion library (window.Motion, /static/motion.min.js) is loaded by the
 * layout BEFORE that bundle for the APP's own use; nothing in this file
 * calls it.
 * The chart library (window.Chart, /static/chart.min.js) is the other way
 * round: no layout links it, and this file injects the script tag itself the
 * first time a page holds a <canvas data-chart> — most pages never pay for it.
 *
 * STRUCTURE
 * Each behaviour is an independent module in ENHANCERS with `name`, an
 * `init(root)` run once at startup, and an optional `swap(root)` re-run on
 * every htmx swap. Adding a behaviour means adding an entry — no existing
 * module is edited, and one throwing cannot stop the others.
 */
(function () {
  "use strict";

  /* ================================================================ *
   * icons — one external sprite, referenced with <use>.
   * Stroke-based on a 24 grid, currentColor throughout, so an icon takes
   * the colour of whatever it sits in and needs no palette knowledge.
   * The sprite is assets.ts's to serve; this file only knows its URL.
   * ================================================================ */
  var ICON_SPRITE = "/static/icons.svg";

  /* THE VISITOR'S MOTION PREFERENCE, ON <html> FOR THE APP TO SELECT ON.
     prefers-reduced-motion is mirrored as html.reduced-motion at parse time
     (this script is deferred, so the class is there before the app's own
     app.js runs and before first paint settles), and html[data-motion="off"]
     — the switch the pixel gate sets to photograph a page still — sets the
     same class. The app's CSS and JS read ONE signal: `html.reduced-motion`
     means render the final state and do not move. Kept live: a visitor who
     flips the preference mid-visit is honoured. */
  (function () {
    try {
      var root = document.documentElement;
      var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
      var apply = function () {
        var off = (mq && mq.matches) || root.getAttribute("data-motion") === "off";
        root.classList.toggle("reduced-motion", !!off);
      };
      apply();
      if (mq && typeof mq.addEventListener === "function") mq.addEventListener("change", apply);
      if (window.MutationObserver) new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
    } catch (e) { /* no matchMedia: leave the class off, which is the safe state */ }
  })();

  /* THE LOOK IS STAMPED ON <html> SO THE STYLESHEET CAN SELECT ON IT.
     theme.css writes `--look: <id>` on :root (the platform's, from the
     blueprint), and the navbar's whole treatment — its height, its ground,
     the brand mark, the link style, the button — is keyed on
     html[data-look="<id>"] in shell.css, so no two looks share a bar and the
     model does nothing to get that. A custom property cannot be selected on
     (style container queries are not in every engine yet), so the attribute
     is the bridge: read once here, at parse time — this script is deferred,
     so the stylesheets have loaded — and again at init in case the theme
     stylesheet was still on its way. AN APP'S OWN VALUE WINS: the attribute
     is only written when absent, so an app that stamps data-look itself, or
     that wants none, is left alone. */
  function stampLook() {
    try {
      var root = document.documentElement;
      if (root.hasAttribute("data-look")) return;
      var look = (getComputedStyle(root).getPropertyValue("--look") || "").trim().replace(/^["']|["']$/g, "");
      if (look && /^[a-z0-9-]+$/.test(look)) root.setAttribute("data-look", look);
    } catch (e) { /* no computed style yet: init tries again */ }
  }
  stampLook();

  /* ================================================================ *
   * small helpers
   * ================================================================ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /** The nearest ancestor (inclusive) matching sel, tolerant of text nodes. */
  function closest(node, sel) {
    var el = node && node.nodeType === 1 ? node : node && node.parentElement;
    return el ? el.closest(sel) : null;
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* ================================================================ *
   * toasts — the one thing this file creates.
   *
   * An app raises one three ways, and none of them require app JS:
   *   1. respond with header:  HX-Trigger: {"toast":{"text":"Saved","tone":"success"}}
   *   2. render an element:    <div data-toast data-tone="success">Saved</div>
   *   3. call:                 window.toast("Saved", "success")
   * ================================================================ */
  // Lucide names, resolved against the external sprite. v3 carried its own
  // 55-icon sprite in this file under i-* ids; v4 serves lucide's 1,820 at
  // /static/icons.svg and these four are the only ones this file itself draws.
  var TOAST_ICON = { success: "circle-check", danger: "circle-x", warning: "triangle-alert", info: "info" };

  function toastHost() {
    var host = $(".toasts");
    if (!host) {
      host = document.createElement("div");
      host.className = "toasts";
      host.setAttribute("role", "status");
      host.setAttribute("aria-live", "polite");
      document.body.appendChild(host);
    }
    return host;
  }

  function toast(text, tone, ms) {
    if (!text) return;
    var el = document.createElement("div");
    el.className = "toast" + (tone && tone !== "info" ? " toast-" + tone : "");
    var icon = TOAST_ICON[tone] || TOAST_ICON.info;
    var svg = '<svg class="icon" aria-hidden="true"><use href="' + ICON_SPRITE + '#' + icon + '"></use></svg>';
    el.innerHTML = svg + "<div>" + String(text).replace(/[<>&]/g, function (c) {
      return { "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c];
    }) + "</div>";
    toastHost().appendChild(el);
    var life = typeof ms === "number" ? ms : 4200;
    setTimeout(function () {
      el.classList.add("is-leaving");
      setTimeout(function () { el.remove(); }, prefersReducedMotion() ? 0 : 220);
    }, life);
  }

  window.toast = toast;

  /* ================================================================ *
   * ENHANCERS
   * Each is independent. `init` runs once; `swap` runs again after every
   * htmx swap, against the swapped subtree.
   * ================================================================ */
  var ENHANCERS = [];

  /* ---- navigation drawer -------------------------------------------
     The checkbox does the opening. This closes it on the two events CSS
     cannot see: a link being followed, and Escape. */
  ENHANCERS.push({
    name: "drawer",
    init: function () {
      document.addEventListener("click", function (e) {
        // `.drawer a` is the landing shell's mobile panel — a same-page
        // anchor there scrolls but never navigates, so without this the
        // panel stays open over the section it just jumped to.
        var link = closest(e.target, ".sidebar a, .sidebar .nav-item, .drawer a");
        if (!link) return;
        var box = $(".navopen");
        if (box) box.checked = false;
      });
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") return;
        var box = $(".navopen");
        if (box && box.checked) box.checked = false;
      });
    },
  });

  /* ---- the bar's height and the page's scroll state --------------------
     Two facts the stylesheet cannot know: how tall the bar is (--bar-h on
     <html>, so an island look can pull the hero up beneath it) and whether
     the page has scrolled (data-scrolled on <html>, so the island's strip
     paints only once something could pass under the bar — at rest the hero
     shows through and there is no seam at the bar's edge). */
  ENHANCERS.push({
    name: "bar",
    init: function () {
      var root = document.documentElement;
      var bar = document.querySelector(".navbar, .topbar");
      if (!bar) return;
      function measure() { root.style.setProperty("--bar-h", bar.offsetHeight + "px"); }
      measure();
      if (typeof ResizeObserver === "function") new ResizeObserver(measure).observe(bar);
      else window.addEventListener("resize", measure);
      var queued = false;
      function settle() {
        queued = false;
        if (window.scrollY > 4) root.setAttribute("data-scrolled", "");
        else root.removeAttribute("data-scrolled");
      }
      window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(settle); } }, { passive: true });
      settle();
    },
  });

  /* ---- accordion -----------------------------------------------------
     <div class="acc"><details class="acc-item"> … is the markup. Two things
     the browser does not do on its own (owner's ask, 2026-09-12):
       ONE OPEN AT A TIME — opening an item closes its siblings in the same
       .acc. The native `name` attribute does this in new engines; this
       covers every engine and the markup nobody remembered to name.
       A SHORT SLIDE — 180ms on the body's height, ease-out. Nothing heavier;
       under reduced motion the toggle is instant. Closing is animated by
       holding the element open until the slide ends, then removing `open`.
     A body that is mid-slide is marked data-sliding so a double click cannot
     stack two animations. */
  ENHANCERS.push({
    name: "accordion",
    init: function () {
      var DUR = 180;
      function bodyOf(d) { return d.querySelector(".acc-body"); }
      function slide(body, from, to, done) {
        if (motionOff() || typeof body.animate !== "function") { done(); return; }
        body.setAttribute("data-sliding", "");
        body.style.overflow = "hidden";
        var a = body.animate([{ height: from + "px", opacity: from ? 1 : 0.6 }, { height: to + "px", opacity: to ? 1 : 0.6 }], { duration: DUR, easing: "ease-out" });
        var finish = function () { body.style.overflow = ""; body.style.height = ""; body.removeAttribute("data-sliding"); done(); };
        a.onfinish = finish; a.oncancel = finish;
      }
      document.addEventListener("click", function (e) {
        var head = closest(e.target, ".acc-item > .acc-head");
        if (!head) return;
        var item = head.parentElement;
        var body = bodyOf(item);
        if (!body || body.hasAttribute("data-sliding")) { if (body) e.preventDefault(); return; }
        e.preventDefault();
        if (item.open) {
          slide(body, body.getBoundingClientRect().height, 0, function () { item.open = false; });
          return;
        }
        // Close the open sibling first, sliding it shut.
        var group = closest(item, ".acc");
        if (group) {
          $$(".acc-item[open]", group).forEach(function (other) {
            if (other === item || closest(other.parentElement, ".acc") !== group) return;
            var ob = bodyOf(other);
            if (ob) slide(ob, ob.getBoundingClientRect().height, 0, function () { other.open = false; });
            else other.open = false;
          });
        }
        item.open = true;
        var h = body.getBoundingClientRect().height;
        slide(body, 0, h, function () {});
      });
    },
  });

  /* ---- dropdown menus ------------------------------------------------
     <details class="dropdown"> is the markup. The browser opens and closes
     it; this adds the two behaviours it lacks. */
  ENHANCERS.push({
    name: "dropdown",
    init: function () {
      document.addEventListener("click", function (e) {
        $$("details.dropdown[open]").forEach(function (d) {
          if (!d.contains(e.target)) d.removeAttribute("open");
        });
      });
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") return;
        $$("details.dropdown[open]").forEach(function (d) {
          d.removeAttribute("open");
          var s = $("summary", d);
          if (s) s.focus();
        });
      });
      // A menu item that acts is a menu item that should close its menu.
      document.addEventListener("click", function (e) {
        var item = closest(e.target, ".menu-item");
        if (!item) return;
        var d = closest(item, "details.dropdown");
        if (d) d.removeAttribute("open");
      });
    },
  });

  /* ---- a menu never opens off the screen ------------------------------
     (2026-09-16) A generated app put its phone menu behind a burger at the
     RIGHT edge of the bar and anchored the panel to the burger's LEFT edge,
     so on a 390px screen it opened from 330px to 522px — "He… St… Br…", cut
     in half, the page unusable on the one device the menu exists for. The
     anchor is the app's choice and it is usually right; what no app should
     have to get right is the arithmetic of where the screen ends. So after
     every click (the frame after, when the app's own handler has opened
     whatever it opens), any visible menu panel that crosses an edge is
     re-anchored to the edge it crosses and capped to the screen's width.

     Works for <details class="dropdown"> and for a div the app toggles
     itself, because it reads what is ON SCREEN rather than how it got
     there. The inline styles it writes are removed the next time the panel
     fits, so a menu that opens somewhere wider is left alone. */
  ENHANCERS.push({
    name: "menu-in-viewport",
    init: function () {
      var PANELS = ".dropdown-menu, .menu, [role=\"menu\"]";
      var GUTTER = 8;
      function fit() {
        var vw = document.documentElement.clientWidth || window.innerWidth;
        $$(PANELS).forEach(function (m) {
          var r = m.getBoundingClientRect();
          if (!r.width || !r.height) return; // closed
          if (m.hasAttribute("data-pab-fit")) {
            // Undo our own nudge first, then measure the panel as the app placed it.
            m.style.left = ""; m.style.right = ""; m.style.maxWidth = "";
            m.removeAttribute("data-pab-fit");
            r = m.getBoundingClientRect();
          }
          var over = r.right > vw - GUTTER, under = r.left < GUTTER;
          if (!over && !under) return;
          m.setAttribute("data-pab-fit", "");
          m.style.maxWidth = (vw - GUTTER * 2) + "px";
          if (over) { m.style.left = "auto"; m.style.right = "0"; }
          else { m.style.right = "auto"; m.style.left = "0"; }
          // Anchored to its parent's edge and still off the screen: pull it by the difference.
          var r2 = m.getBoundingClientRect();
          if (r2.right > vw - GUTTER) m.style.right = (r2.right - (vw - GUTTER)) + "px";
          else if (r2.left < GUTTER) m.style.left = (GUTTER - r2.left) + "px";
        });
      }
      document.addEventListener("click", function () {
        (window.requestAnimationFrame || setTimeout)(fit);
      });
      document.addEventListener("toggle", function () {
        (window.requestAnimationFrame || setTimeout)(fit);
      }, true); // <details> fires toggle, which does not bubble
      window.addEventListener("resize", fit);
    },
  });

  /* ---- confirm ---------------------------------------------------------
     hx-confirm="Delete this?" used to be the browser's own window.confirm —
     a grey system box over a designed page, on every delete of every app
     (owner, 2026-09-15). htmx asks first: it fires htmx:confirm with the
     question and an issueRequest() to call when the answer is yes. This
     answers it with ONE shared <dialog class="modal"> drawn from the same
     parts every app already styles — a title, the question, Cancel and a
     danger Confirm. Nothing in the markup changes: hx-confirm keeps working
     exactly as written, just no longer as an alert. Escape, the backdrop
     and Cancel all mean no. */
  ENHANCERS.push({
    name: "confirm",
    init: function () {
      var dlg = null, ask = null;
      function build() {
        dlg = document.createElement("dialog");
        dlg.className = "modal";
        dlg.id = "pab-confirm";
        dlg.innerHTML =
          '<div class="modal-head"><h2 class="modal-title" id="pab-confirm-title">Are you sure?</h2></div>' +
          '<div class="modal-body"><p id="pab-confirm-text"></p></div>' +
          '<div class="modal-foot"><button type="button" class="btn btn-outline" data-confirm-no>Cancel</button>' +
          '<button type="button" class="btn btn-danger" data-confirm-yes>Confirm</button></div>';
        dlg.setAttribute("aria-labelledby", "pab-confirm-title");
        document.body.appendChild(dlg);
        dlg.addEventListener("click", function (e) {
          if (closest(e.target, "[data-confirm-yes]")) { var go = ask; ask = null; dlg.close(); if (go) go(); return; }
          if (closest(e.target, "[data-confirm-no]")) { ask = null; dlg.close(); return; }
          if (e.target === dlg) { ask = null; dlg.close(); } // backdrop
        });
        dlg.addEventListener("cancel", function () { ask = null; }); // Escape
      }
      document.addEventListener("htmx:confirm", function (e) {
        var d = e.detail || {};
        if (!d.question || typeof d.issueRequest !== "function") return; // not an hx-confirm
        var el = d.elt || e.target;
        if (el && el.hasAttribute && el.hasAttribute("data-native-confirm")) return; // an app that WANTS the browser's box
        e.preventDefault();
        if (!dlg) build();
        var text = $("#pab-confirm-text", dlg);
        text.textContent = d.question;
        var yes = $("[data-confirm-yes]", dlg);
        var word = el && el.getAttribute && el.getAttribute("data-confirm-label");
        yes.textContent = word || (/\bdelete|remove|cancel|clear|reset\b/i.test(d.question) ? (d.question.match(/\b(Delete|Remove|Cancel|Clear|Reset)\b/i) || ["Confirm"])[0] : "Confirm");
        ask = function () { d.issueRequest(true); };
        if (typeof dlg.showModal === "function") { dlg.showModal(); setTimeout(function () { yes.focus(); }, 30); }
        else if (window.confirm(d.question)) ask();
      });
    },
  });

  /* ---- modals --------------------------------------------------------
     <dialog> does focus trapping, Escape and inertness. All that is left
     is wiring the buttons, declaratively:
        <button data-modal="#add">New</button>
        <dialog id="add" class="modal"> … <button data-modal-close>Cancel</button>
     A click on the backdrop closes it, which <dialog> does not do alone. */
  ENHANCERS.push({
    name: "modal",
    init: function () {
      document.addEventListener("click", function (e) {
        var opener = closest(e.target, "[data-modal]");
        if (opener) {
          /* A BARE ID IS ACCEPTED TOO (2026-09-16). The value is a selector
             ("#add"), and a generated app wrote the natural thing instead —
             data-modal="nav-sheet" — which as a selector looks for a
             <nav-sheet> ELEMENT, finds nothing, and leaves a burger that does
             nothing at all on a phone, with no error anywhere. The selector is
             still tried first, so every existing "#id" and any real selector
             behaves exactly as before; only a miss that looks like an id gets
             a second look. */
          var ref = opener.getAttribute("data-modal") || "";
          var dlg = null;
          try { dlg = $(ref); } catch (err) { dlg = null; }
          if (!dlg && /^[A-Za-z][\w-]*$/.test(ref)) dlg = document.getElementById(ref);
          if (dlg && typeof dlg.showModal === "function") {
            e.preventDefault();
            dlg.showModal();
            var focusTarget = $("[autofocus], .input, .textarea, .select, .btn-primary", dlg);
            if (focusTarget) setTimeout(function () { focusTarget.focus(); }, 40);
          }
          return;
        }
        var closer = closest(e.target, "[data-modal-close]");
        if (closer) {
          var own = closest(closer, "dialog");
          if (own) { e.preventDefault(); own.close(); }
          return;
        }
        // Backdrop: the click lands on the <dialog> itself, never on its panel.
        /* A .sheet is a modal that slides from the side, and the primitives
           ship both — so the backdrop closes either. Before, a sheet could be
           opened and then only closed by a button inside it. */
        if (e.target && e.target.nodeName === "DIALOG" && (e.target.classList.contains("modal") || e.target.classList.contains("sheet"))) {
          var r = e.target.getBoundingClientRect();
          var outside =
            e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right;
          if (outside) e.target.close();
        }
      });
      /* CLOSE ON SUCCESS — the request that succeeded must be the marked
         form's OWN. This used to run on every htmx:afterSwap and close any
         open dialog holding a [data-close-on-success] element — the "it
         saved but nothing happened" fix — and it also fired for the GET that
         LOADS a form into a modal: the dialog opened and shut in the same
         tick, on every app that fills its modals with htmx ("New product"
         did nothing at all, 2026-09-12). htmx:afterRequest bubbles from the
         element that issued the request, so walking up from there reaches
         the marked form (or a marked dialog around it) only when the request
         was that form's; and a GET is never a save. */
      document.addEventListener("htmx:afterRequest", function (e) {
        var d = e.detail || {};
        if (!d.successful) return;
        var verb = d.requestConfig && d.requestConfig.verb;
        if (!verb || verb === "get") return;
        var el = closest(e.target, "[data-close-on-success]");
        var dlg = el && closest(el, "dialog");
        if (dlg && dlg.open) dlg.close();
      });
    },
  });

  /* ---- tabs ------------------------------------------------------------
     Purely client-side tabs, for panels already present in the DOM. Tabs
     that fetch their panel use htmx instead and need nothing here. */
  ENHANCERS.push({
    name: "tabs",
    init: function () {
      document.addEventListener("click", function (e) {
        var tab = closest(e.target, ".tab[data-panel]");
        if (!tab) return;
        e.preventDefault();
        var group = closest(tab, ".tabs");
        if (!group) return;
        $$(".tab[data-panel]", group).forEach(function (t) {
          var on = t === tab;
          t.setAttribute("aria-selected", on ? "true" : "false");
          var panel = $(t.getAttribute("data-panel"));
          if (panel) panel.hidden = !on;
        });
      });
    },
  });

  /* ---- filter groups: the selection follows the request, and filters combine
     (2026-09-16) A generated library app put its status tabs and its genre
     chips OUTSIDE the list they filter: each carried hx-get with
     hx-target="#book-results", so a click swapped the list and pushed the URL
     — and left aria-selected="true" on "All" for ever, because the strip was
     never re-rendered. The owner: "I move to a different tab and the
     underline does not come", "I apply Fantasy and it still shows All
     genres". And once the underline DID move, the next thing showed: every
     link carried ONE parameter, so choosing Fantasy while on Reading threw
     Reading away — the tab said Reading and the list held finished books.
     The server combined both filters correctly the whole time.

     Two mechanisms, both about groups:

       1. FILTERS COMBINE. A request issued by a member of a FILTER group (its
          members' URLs carry query parameters, all on one path) also carries
          what every OTHER filter group on that path currently has selected —
          added in htmx:configRequest, only for keys the clicked link does not
          already name. "All genres" names no genre, so it keeps the status
          and drops the genre, which is what it means. Nothing is merged into
          a request from anything that is NOT a member ("Clear filters" must
          clear).

       2. THE SELECTION IS WHAT THE REQUEST ASKED FOR, not what was clicked.
          Before any request on a group's path, each group selects the member
          whose parameters the request carries — the most specific match, so
          "All" (no parameters) wins only when nothing else does. That keeps
          the strips honest after a combine, after "Clear filters", and after
          the back button. A group with no parameters (a Grid/List switch on
          one URL) falls back to "the clicked member is selected".

     A group is a [role=tablist], a .tabs, a [role=radiogroup], a .seg or
     .segmented control, or siblings that carry aria-pressed. The state it
     writes is the state the markup already used — aria-selected for tabs,
     aria-pressed for chips, the active class (is-active / active) when a
     member carried one — so every app's CSS keeps working. A group with more
     than one member pressed is multi-select and is left to the clicked flip. */
  ENHANCERS.push({
    name: "selection-follows-request",
    init: function () {
      var GROUPS = '[role="tablist"], .tabs, [role="radiogroup"], .seg, .segmented';
      var ACTIVE = ["is-active", "active", "is-selected", "selected"];

      function urlOf(m) { return m.getAttribute("hx-get") || m.getAttribute("href") || ""; }
      function parse(u) {
        try { var x = new URL(u, location.href); return { path: x.pathname, params: x.searchParams }; }
        catch (err) { return null; }
      }
      function membersOf(group) {
        if (group.getAttribute("role") === "tablist" || group.classList.contains("tabs")) {
          var tabs = $$('[role="tab"], .tab', group).filter(function (m) { return closest(m, GROUPS) === group; });
          if (tabs.length) return tabs;
        }
        return Array.prototype.slice.call(group.children).filter(function (m) {
          return m.nodeType === 1 && (m.hasAttribute("hx-get") || m.hasAttribute("href") || m.hasAttribute("aria-pressed") || m.hasAttribute("aria-selected"));
        });
      }
      /** Every group on the page, each as {el, members}. aria-pressed siblings
       *  outside any GROUPS container are a group of their own. */
      function allGroups() {
        var out = [], seen = [];
        $$(GROUPS).forEach(function (g) {
          var m = membersOf(g);
          if (m.length >= 2) { out.push({ el: g, members: m }); seen = seen.concat(m); }
        });
        var parents = [];
        $$("[aria-pressed]").forEach(function (b) {
          if (seen.indexOf(b) >= 0 || !b.parentElement || parents.indexOf(b.parentElement) >= 0) return;
          parents.push(b.parentElement);
          var sib = Array.prototype.slice.call(b.parentElement.children).filter(function (x) { return x.hasAttribute && x.hasAttribute("aria-pressed"); });
          if (sib.length >= 2) out.push({ el: b.parentElement, members: sib });
        });
        return out;
      }
      /** A FILTER group: members' URLs carry parameters, and all share one path. */
      function filterPath(group) {
        var path = null, anyParams = false;
        for (var i = 0; i < group.members.length; i++) {
          var p = parse(urlOf(group.members[i]));
          if (!p) return null;
          if (path === null) path = p.path; else if (p.path !== path) return null;
          if (Array.from(p.params.keys()).length) anyParams = true;
        }
        return anyParams ? path : null;
      }
      function stateOf(list) {
        var el = list[0];
        var attr = null;
        for (var i = 0; i < list.length && !attr; i++) {
          if (list[i].hasAttribute("aria-pressed")) attr = "aria-pressed";
          else if (list[i].getAttribute("role") === "tab" || list[i].hasAttribute("aria-selected")) attr = "aria-selected";
        }
        var cls = null;
        for (var j = 0; j < list.length && !cls; j++) {
          for (var k = 0; k < ACTIVE.length; k++) if (list[j].classList.contains(ACTIVE[k])) { cls = ACTIVE[k]; break; }
        }
        return { attr: attr, cls: cls, el: el };
      }
      function isOn(m, st) {
        if (st.attr) return m.getAttribute(st.attr) === "true";
        return !!(st.cls && m.classList.contains(st.cls));
      }
      function select(list, chosen) {
        var st = stateOf(list);
        list.forEach(function (m) {
          var on = m === chosen;
          if (st.attr) m.setAttribute(st.attr, on ? "true" : "false");
          if (st.cls) m.classList.toggle(st.cls, on);
          if (m.getAttribute("role") === "tab") m.setAttribute("tabindex", on ? "0" : "-1");
        });
      }
      function groupOf(el) {
        var gs = allGroups();
        for (var i = 0; i < gs.length; i++) if (gs[i].members.indexOf(el) >= 0) return gs[i];
        return null;
      }

      // 1. FILTERS COMBINE
      document.addEventListener("htmx:configRequest", function (e) {
        var d = e.detail || {};
        var el = d.elt;
        if (!el || String(d.verb || "").toLowerCase() !== "get" || !d.parameters) return;
        var mine = groupOf(el);
        if (!mine) return;
        var path = filterPath(mine);
        if (!path) return;
        var own = parse(urlOf(el));
        allGroups().forEach(function (g) {
          if (g.el === mine.el || filterPath(g) !== path) return;
          var st = stateOf(g.members);
          var on = g.members.filter(function (m) { return isOn(m, st); });
          if (on.length !== 1) return;
          var sel = parse(urlOf(on[0]));
          if (!sel) return;
          sel.params.forEach(function (v, k) {
            if (own && own.params.has(k)) return;
            if (Object.prototype.hasOwnProperty.call(d.parameters, k)) return;
            d.parameters[k] = v;
          });
        });
      });

      // 2. THE SELECTION IS WHAT THE REQUEST ASKED FOR
      document.addEventListener("htmx:beforeRequest", function (e) {
        var d = e.detail || {};
        var el = d.elt;
        var cfg = d.requestConfig || {};
        if (String(cfg.verb || "").toLowerCase() !== "get") return;
        var finalPath = (d.pathInfo && d.pathInfo.finalRequestPath) || cfg.path || "";
        var req = parse(finalPath);
        if (!req) return;
        // A GET's parameters are in its URL; fold in any htmx has not appended yet.
        var params = new URLSearchParams(req.params.toString());
        var extra = cfg.parameters || {};
        Object.keys(extra).forEach(function (k) {
          var v = extra[k];
          if (Array.isArray(v)) v = v[0];
          if (!params.has(k) && v != null && v !== "") params.set(k, String(v));
        });
        allGroups().forEach(function (g) {
          var path = filterPath(g);
          if (path) {
            if (path !== req.path) return;
            var st = stateOf(g.members);
            var multi = st.attr === "aria-pressed" && g.members.filter(function (m) { return isOn(m, st); }).length > 1;
            if (multi) return;
            var best = null, bestN = -1;
            g.members.forEach(function (m) {
              var p = parse(urlOf(m));
              if (!p) return;
              var n = 0, ok = true;
              p.params.forEach(function (v, k) { if (params.get(k) === v) n++; else ok = false; });
              if (ok && n > bestN) { best = m; bestN = n; }
            });
            if (best) select(g.members, best);
          } else if (el && g.members.indexOf(el) >= 0) {
            var st2 = stateOf(g.members);
            if (st2.attr === "aria-pressed" && g.members.filter(function (m) { return isOn(m, st2); }).length > 1) {
              el.setAttribute("aria-pressed", el.getAttribute("aria-pressed") === "true" ? "false" : "true");
              return;
            }
            select(g.members, el);
          }
        });
      });
    },
  });

  /* ---- a filter field keeps the value it filtered by --------------------
     The other half of the same complaint. A <select name="genre"> INSIDE the
     region a GET swaps is re-rendered by the server — and when the view
     forgets to mark the chosen option, the list shows Fantasy while the
     select says All. After a GET swap, a named control in the NEW content
     that came back at its default is given the value the request actually
     sent. GET only: a POST that re-renders an empty "Add" form is emptied on
     purpose, and refilling it would put back what was just saved. A control
     the server rendered with a different, non-default value is left alone. */
  ENHANCERS.push({
    name: "filter-keeps-value",
    init: function () {
      document.addEventListener("htmx:afterSwap", function (e) {
        var d = e.detail || {};
        var cfg = d.requestConfig || {};
        if (String(cfg.verb || "").toLowerCase() !== "get") return;
        var params = cfg.parameters || {};
        var target = d.target;
        if (!target || !target.querySelectorAll) return;
        $$("select[name], input[name]", target).forEach(function (c) {
          var name = c.getAttribute("name");
          if (!Object.prototype.hasOwnProperty.call(params, name)) return;
          var sent = params[name];
          if (Array.isArray(sent)) sent = sent[0];
          sent = sent == null ? "" : String(sent);
          if (!sent) return;
          if (c.tagName === "SELECT") {
            var atDefault = c.selectedIndex <= 0;
            var has = Array.prototype.some.call(c.options, function (o) { return o.value === sent; });
            if (atDefault && has) c.value = sent;
          } else if (c.type === "radio" || c.type === "checkbox") {
            if (c.value === sent && !$('input[name="' + name.replace(/"/g, "") + '"]:checked', target)) c.checked = true;
          } else if (c.type !== "hidden" && c.type !== "password" && !c.value) {
            c.value = sent;
          }
        });
      });
    },
  });

  /* ---- copy to clipboard ------------------------------------------------ */
  ENHANCERS.push({
    name: "copy",
    init: function () {
      document.addEventListener("click", function (e) {
        var btn = closest(e.target, "[data-copy]");
        if (!btn || !navigator.clipboard) return;
        e.preventDefault();
        navigator.clipboard.writeText(btn.getAttribute("data-copy")).then(
          function () { toast("Copied", "success", 1800); },
          function () { toast("Could not copy", "danger"); }
        );
      });
    },
  });

  /* ---- dark mode -------------------------------------------------------
     The palette exists twice in theme.css — a :root set and a
     html[data-theme="dark"] set, both written by the platform — so switching
     is one attribute on <html>. This flips it, remembers it, and keeps every
     toggle's aria-pressed honest. The layout's head applies the remembered
     value before first paint; this is the fail-safe for a layout without
     that line.

     AN APP MAY ALREADY HAVE A TOGGLE HANDLER OF ITS OWN. The two apps that
     asked for dark mode before this existed each wired a click handler on
     the same [data-theme-toggle] button, and app.js runs in this bundle.
     Two handlers flipping one attribute is a button that does nothing. So
     this one listens in the CAPTURE phase, lets every other handler run,
     and flips only if nothing else did — then persists whatever value
     stands, so the app's own choice and ours never disagree. */
  /* ---- look ------------------------------------------------------------
     The second attempt at the stamp above: by init every stylesheet has
     applied, so a --look the parse-time read missed is caught here. */
  ENHANCERS.push({
    name: "look",
    init: function () { stampLook(); },
  });

  ENHANCERS.push({
    name: "theme",
    init: function () {
      var KEY = "theme";
      var root = document.documentElement;

      function remembered() {
        try {
          var v = localStorage.getItem(KEY);
          return v === "dark" || v === "light" ? v : null;
        } catch (e) { return null; }
      }
      function remember(v) {
        try { localStorage.setItem(KEY, v); } catch (e) { /* storage blocked */ }
      }
      // THE ATTRIBUTE BEING ABSENT DOES NOT MEAN LIGHT. An owner can pick dark
      // as the DEFAULT on the blueprint card, and then theme.css writes the
      // dark set on :root with `color-scheme: dark` — no attribute anywhere.
      // v3 read "no attribute" as light, so on such a page the first click
      // set "dark" (already dark, nothing visible) and only the second
      // reached light. The computed color-scheme is the one place the real
      // default can be read, and it is what the stylesheet itself declared.
      function current() {
        var v = root.getAttribute("data-theme");
        if (v === "dark" || v === "light") return v;
        try {
          var cs = getComputedStyle(root).colorScheme || "";
          return cs.indexOf("dark") !== -1 ? "dark" : "light";
        } catch (e) { return "light"; }
      }
      function reflect() {
        var dark = current() === "dark";
        $$("[data-theme-toggle]").forEach(function (b) {
          b.setAttribute("aria-pressed", dark ? "true" : "false");
        });
      }

      if (!root.hasAttribute("data-theme")) {
        var v = remembered();
        if (v) root.setAttribute("data-theme", v);
      }
      reflect();
      // Whoever sets the attribute — this file, the app's own script, or the
      // layout's pre-paint line landing after this ran — the toggle says so.
      // Measured: an app's own init stamped data-theme AFTER this init, and the
      // button read "not pressed" on a dark page until the first click.
      if (window.MutationObserver) {
        new MutationObserver(reflect).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
      }

      document.addEventListener("click", function (e) {
        var btn = closest(e.target, "[data-theme-toggle]");
        if (!btn) return;
        // A toggle inside a form must not submit it, and one written as a
        // link must not navigate.
        e.preventDefault();
        var before = current();
        setTimeout(function () {
          var after = current();
          if (after === before) {
            after = before === "dark" ? "light" : "dark";
            root.setAttribute("data-theme", after);
          }
          remember(after);
          reflect();
        }, 0);
      }, true);
    },
    swap: function () {
      var root = document.documentElement;
      var v = root.getAttribute("data-theme");
      var dark = v ? v === "dark" : (getComputedStyle(root).colorScheme || "").indexOf("dark") !== -1;
      $$("[data-theme-toggle]").forEach(function (b) {
        b.setAttribute("aria-pressed", dark ? "true" : "false");
      });
    },
  });

  /* ---- forms -----------------------------------------------------------
     data-reset-on-success is inherited from htmx-mvc, where it was the only
     behaviour this file had. Kept identical so the instruction in prompt.md
     means the same thing on every template. */
  ENHANCERS.push({
    name: "forms",
    init: function () {
      document.body.addEventListener("htmx:afterRequest", function (e) {
        var form = e.target;
        if (!form || form.nodeName !== "FORM") return;
        if (!e.detail || !e.detail.successful) return;
        if (form.hasAttribute("data-reset-on-success")) form.reset();
      });
    },
    swap: function (root) {
      // Declared toasts: <div data-toast data-tone="success">Saved</div>
      $$("[data-toast]", root).forEach(function (el) {
        toast(el.textContent.trim(), el.getAttribute("data-tone") || "info");
        el.remove();
      });
    },
  });

  /* ---- htmx: progress, errors, entrance --------------------------------- */
  ENHANCERS.push({
    name: "htmx",
    init: function () {
      var bar = null;
      var timer = null;

      function startBar() {
        if (prefersReducedMotion()) return;
        if (!bar) {
          bar = document.createElement("div");
          bar.className = "route-progress";
          document.body.appendChild(bar);
        }
        bar.style.opacity = "1";
        bar.style.width = "0";
        // Two frames: the browser must paint width:0 before the transition
        // to 70% has anything to animate from.
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { if (bar) bar.style.width = "70%"; });
        });
      }
      function endBar() {
        if (!bar) return;
        bar.style.width = "100%";
        clearTimeout(timer);
        timer = setTimeout(function () {
          if (bar) bar.style.opacity = "0";
        }, 180);
      }

      document.body.addEventListener("htmx:beforeRequest", function (e) {
        // Only whole-view navigations get a progress bar; a row delete does not.
        var t = e.detail && e.detail.elt;
        if (t && t.getAttribute && t.getAttribute("hx-target") === "body") startBar();
        else if (t && t.closest && t.closest("[data-route]")) startBar();
      });
      document.body.addEventListener("htmx:afterRequest", endBar);

      // A failed request must never be silent. Without this the visitor
      // clicks Save, nothing moves, and nothing anywhere says why.
      document.body.addEventListener("htmx:responseError", function (e) {
        var status = e.detail && e.detail.xhr ? e.detail.xhr.status : 0;
        toast(status === 404 ? "That is no longer there." : "Something went wrong. Please try again.", "danger");
        endBar();
      });
      document.body.addEventListener("htmx:sendError", function () {
        toast("You appear to be offline.", "danger");
        endBar();
      });
      document.body.addEventListener("htmx:timeout", function () {
        toast("That took too long. Please try again.", "warning");
        endBar();
      });

      // Server-raised toasts: HX-Trigger: {"toast": {"text": "...", "tone": "success"}}
      document.body.addEventListener("toast", function (e) {
        var d = e.detail || {};
        toast(d.text || d.value || "", d.tone || "info");
      });
    },
    swap: function (root) {
      if (root && root.classList && root.dataset && "animate" in root.dataset) {
        root.classList.remove("fade-in");
        void root.offsetWidth; // restart the animation on a re-swap
        root.classList.add("fade-in");
      }
    },
  });

  /* ---- external links --------------------------------------------------
     rel=noopener on every target=_blank, without asking the app to
     remember it. A tab opened without it can navigate the opener away. */
  ENHANCERS.push({
    name: "links",
    swap: function (root) {
      $$('a[target="_blank"]', root).forEach(function (a) {
        var rel = a.getAttribute("rel") || "";
        if (rel.indexOf("noopener") === -1) a.setAttribute("rel", (rel + " noopener noreferrer").trim());
      });
    },
  });

  /* ---- the builder's element picker ---------------------------------
     "Click the thing you want changed, then say what to change."

     WHY IT LIVES IN THE APP AND NOT IN THE BUILDER
     The preview iframe is CROSS-SITE — apps are on *.pabbly.app, the builder
     on studio.pabbly.com — so the builder cannot read this document, cannot
     attach a listener to it, and cannot draw a highlight over an element in
     it. Every one of those has to happen on this side. postMessage is the only
     channel that crosses, so the builder asks, and this answers.

     WHAT IT SENDS BACK, and why it is shaped this way
     A CSS selector alone is a poor instruction: the agent edits SOURCE, and
     `div > div:nth-child(3)` does not appear anywhere in the source. So the
     descriptor leads with the things that DO appear there — the visible text,
     the component class, the nearest heading — because those are what an agent
     can grep for. The path is context, not the answer.

     ON EXPOSURE: this reports the app's own public DOM to whoever framed it,
     and that is not a leak worth defending against. These apps have no
     authentication by default and their markup is one View Source away for
     anyone who can reach them. The reply still goes to exactly the origin that
     asked (never "*"), the picker does nothing until a human clicks, and it
     stays inert unless the page is framed at all. */
  ENHANCERS.push({
    name: "picker",
    init: function () {
      // Not framed: there is no builder to talk to, so none of this exists.
      if (window === window.top) return;

      var on = false;
      var parentOrigin = null;
      var box = null;   // the outline that follows the pointer
      var tag = null;   // the little label naming what is under it

      /* Components the design system defines, most specific first. The nearest
         one is what a person would NAME when describing the thing they clicked
         ("the card", "the table row"), which is what makes it useful. */
      var COMPONENTS = [
        "modal", "sheet", "menu", "toast", "alert", "empty", "card-head",
        "card-foot", "card", "table-wrap", "table", "field-row", "field",
        "form-actions", "page-head", "topbar", "sidebar", "nav-item", "nav",
        "stat", "badge", "chip", "tabs", "tab", "pager", "crumbs", "avatar",
        "progress", "segmented", "btn", "input", "textarea", "select", "label",
      ];

      function styles(el, css) {
        for (var k in css) if (Object.prototype.hasOwnProperty.call(css, k)) el.style[k] = css[k];
      }

      function ensureChrome() {
        if (box) return;
        box = document.createElement("div");
        // Inline styles on purpose: this must work even where design.css does
        // not define it, and it must never depend on the app's own stylesheet.
        styles(box, {
          position: "fixed", zIndex: "2147483646", pointerEvents: "none",
          border: "2px solid #2f6fed", borderRadius: "3px",
          background: "rgba(47,111,237,0.10)",
          boxShadow: "0 0 0 1px rgba(255,255,255,0.9)",
          transition: "none", display: "none",
        });
        tag = document.createElement("div");
        styles(tag, {
          position: "fixed", zIndex: "2147483647", pointerEvents: "none",
          font: "500 11px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace",
          background: "#2f6fed", color: "#fff", padding: "1px 6px",
          borderRadius: "3px", whiteSpace: "nowrap", display: "none",
          maxWidth: "60vw", overflow: "hidden", textOverflow: "ellipsis",
        });
        document.body.appendChild(box);
        document.body.appendChild(tag);
      }

      function label(el) {
        var s = el.tagName.toLowerCase();
        var comp = componentOf(el);
        if (comp) return comp;
        if (el.id) return s + "#" + el.id;
        var cls = classList(el);
        return s + (cls.length ? "." + cls[0] : "");
      }

      function classList(el) {
        return typeof el.className === "string"
          ? el.className.trim().split(/\s+/).filter(Boolean)
          : [];
      }

      /** The nearest design-system component this element sits in or is. */
      function componentOf(el) {
        var node = el;
        var hops = 0;
        while (node && node !== document.body && hops < 8) {
          var cls = classList(node);
          for (var i = 0; i < COMPONENTS.length; i++) {
            if (cls.indexOf(COMPONENTS[i]) !== -1) return COMPONENTS[i];
          }
          node = node.parentElement;
          hops++;
        }
        return null;
      }

      /** A readable path, capped — context for the agent, not an instruction. */
      function pathOf(el) {
        var parts = [];
        var node = el;
        while (node && node !== document.body && parts.length < 6) {
          var seg = node.tagName.toLowerCase();
          if (node.id) { parts.unshift(seg + "#" + node.id); break; }
          var cls = classList(node).slice(0, 2);
          if (cls.length) seg += "." + cls.join(".");
          parts.unshift(seg);
          node = node.parentElement;
        }
        return parts.join(" > ");
      }

      /** The heading above this element — often the best name a person has. */
      function sectionOf(el) {
        var node = el;
        var hops = 0;
        while (node && node !== document.body && hops < 10) {
          var h = node.querySelector
            ? node.querySelector("h1, h2, h3, .page-title, .card-title, .modal-title")
            : null;
          if (h && h.textContent.trim()) return h.textContent.trim().slice(0, 80);
          node = node.parentElement;
          hops++;
        }
        return null;
      }

      /* Four equal sides read as one value, and a box of zeroes reads as "0".
         The point is a line an agent can scan, not a faithful CSS dump: the
         difference between `0px 0px 0px 0px` and `0` is forty characters of
         prompt that say the same thing.

         NOT CALLED `box`. That name is taken, eleven lines up, by the overlay
         element this enhancer draws — and `var box = null` runs AFTER a hoisted
         function declaration of the same name, so the function is replaced by
         null before anything calls it. It fails as `box is not a function`,
         from inside describe(), which is wrapped in the swallow below: no
         error anywhere, the pick still works, and the measurements are simply
         absent for ever. Found only by making the swallowed error travel in
         the payload (2026-09-03). */
      function sides(cs, prop, suffix) {
        var t = cs.getPropertyValue(prop + "-top" + (suffix || ""));
        var r = cs.getPropertyValue(prop + "-right" + (suffix || ""));
        var b = cs.getPropertyValue(prop + "-bottom" + (suffix || ""));
        var l = cs.getPropertyValue(prop + "-left" + (suffix || ""));
        var all = [t, r, b, l].map(function (v) { return (v || "0px").trim(); });
        var zero = all.every(function (v) { return v === "0px" || v === "0"; });
        if (zero) return "0";
        if (all[0] === all[1] && all[1] === all[2] && all[2] === all[3]) return all[0];
        return all.join(" ");
      }

      /* WHY THE COMPUTED STYLES TRAVEL WITH THE SELECTION.
         Measured over every real use of this picker in production (2026-09-03,
         10 runs across 3 apps): every single pick was a <div>, every request
         was about spacing or position, and **51% of the agent's tool calls went
         into the stylesheets** — six separate searches of design.css in one run
         — against 37% into the views. It was not hunting for the ELEMENT; it
         had that on its first search. It was hunting for what the element's
         spacing currently IS, which the browser already knows and we were
         throwing away. One run took three rounds and a screenshot from the
         owner before it landed.

         So this is the browser answering the question the agent was searching
         for. It is the EFFECTIVE value, not the rule that set it — the agent
         still has to decide where the change belongs — but it starts from the
         number instead of guessing at it.

         The PARENT is here for a reason of its own: "no spacing between these
         chips" is almost never a property of a chip. It is the parent's `gap`,
         and nothing in the old payload mentioned the parent at all. */
      /* THE BORDER, said as one line, and "none" when there is not one.
         Reported because the first real complaint this payload met was "no
         borders are visible in dark mode" — and the payload named padding,
         margin, gap and even border-RADIUS while saying nothing about the
         border itself. The agent had no rendered colour to look at, so it
         guessed a token percentage, deployed, and announced the fix
         (2026-09-03). The alpha in that colour IS the answer to that
         question. */
      function borderOf(cs) {
        var w = sides(cs, "border", "-width");
        if (w === "0") return "none";
        var c = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor].map(readableColor);
        var one = c.every(function (v) { return v === c[0]; });
        return w + " " + (cs.borderTopStyle || "solid") + " " + (one ? c[0] : c.join(" / "));
      }

      /* What the element is actually SITTING ON. A translucent border only
         reads against the colour behind it, and most elements paint no
         background of their own — so the useful value is the nearest ancestor
         that does. Without this the agent is comparing a colour to nothing. */
      function groundOf(el) {
        var node = el;
        var hops = 0;
        while (node && hops < 24) {
          var bg = window.getComputedStyle(node).backgroundColor;
          if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) {
            var cls = classList(node)[0];
            return readableColor(bg) + (node === el ? "" : " (from <" + node.tagName.toLowerCase() + (cls ? "." + cls : "") + ">)");
          }
          node = node.parentElement;
          hops++;
        }
        return null;
      }

      /* `color(srgb 0.199843 0.188706 0.262745)` back into `rgb(51, 48, 67)`.
         Chrome returns the CSS Color 4 form for anything computed through
         color-mix(), which this design system uses for every single token — so
         in practice EVERY colour in this payload arrived in it (seen on a real
         page, 2026-09-03). It is a correct colour and a poor answer: the
         question behind most of these reports is "is this light or dark, and
         does it read against what is behind it", and six decimal places in a
         notation most people have never seen is the long way round to it.
         Left alone if it is any other format — this converts, it never
         guesses. */
      function readableColor(v) {
        var m = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+))?\s*\)$/.exec(String(v || "").trim());
        if (!m) return v;
        var ch = [m[1], m[2], m[3]].map(function (n) { return Math.round(Number(n) * 255); });
        return m[4] !== undefined && Number(m[4]) < 1
          ? "rgba(" + ch.join(", ") + ", " + Number(m[4]) + ")"
          : "rgb(" + ch.join(", ") + ")";
      }

      /* WHICH TOKEN PRODUCED THIS COLOUR.
       *
       * The computed value alone sends the agent hunting. Measured on a real
       * app (2026-09-03): the same report — "no borders are visible in dark
       * mode" — was made THREE times, and each round went
       * `Search design.css`, `Read design.css`, `Read theme.css`,
       * `Read layout.ts` trying to work out which custom property produced the
       * border it could already see. That is the question this answers.
       *
       * Matched by VALUE, not by name: whatever `--border` happens to be
       * called in this app, the token whose computed value equals the colour
       * we are reporting is the one to change. Nothing here knows the design
       * system's vocabulary, which is what makes it work on an app that
       * invented its own.
       *
       * Custom properties are read two ways because neither is universal:
       * newer engines list them when the declaration is iterated, older ones
       * do not, and the fallback reads `:root` out of the app's own
       * stylesheets — same-origin, so the rules are readable. */
      function tokenNames(cs) {
        var names = [];
        try {
          for (var i = 0; i < cs.length; i++) {
            var p = cs[i];
            if (p && p.indexOf("--") === 0) names.push(p);
          }
        } catch (e) { /* not iterable here */ }
        if (names.length) return names;
        try {
          var sheets = document.styleSheets;
          for (var s = 0; s < sheets.length; s++) {
            var rules = sheets[s].cssRules;            // throws if cross-origin
            for (var r = 0; r < rules.length && names.length < 400; r++) {
              var rule = rules[r];
              if (!rule.style || !rule.selectorText) continue;
              if (!/^(:root|html)\b/.test(rule.selectorText)) continue;
              for (var k = 0; k < rule.style.length; k++) {
                var n = rule.style[k];
                if (n && n.indexOf("--") === 0 && names.indexOf(n) === -1) names.push(n);
              }
            }
          }
        } catch (e) { /* a stylesheet we may not read */ }
        return names;
      }

      /* The tokens whose value IS this colour.
       *
       * THE BROWSER RESOLVES, NOT US. `getPropertyValue("--border")` hands
       * back the value as WRITTEN — `#d5d4dc` — while the property it feeds
       * computes to `rgb(213, 212, 220)`, so comparing the two strings never
       * matches anything. Driven in a real browser, that was the whole reason
       * the first version reported nothing at all (2026-09-03). Assigning the
       * raw value to a throwaway element and reading `color` back makes the
       * engine do the conversion, which covers hex, named colours, rgb(),
       * color-mix() and whatever CSS adds next — none of which we have to know
       * about.
       *
       * ALL of the matches, not the first. A design system reuses values, so
       * the same colour is often two names — driven here, the body ink matched
       * `--s-5` before `--ink`, and `--ink` is the one a person would have
       * said. Picking the first is picking arbitrarily; naming both is the
       * honest answer and tells the agent the value is shared. */
      function tokensFor(cs, names, value, resolve) {
        if (!value) return null;
        var want = String(value).trim();
        var hits = [];
        for (var i = 0; i < names.length && hits.length < 3; i++) {
          var raw = cs.getPropertyValue(names[i]).trim();
          if (!raw) continue;
          if (resolve(raw) === want) hits.push(names[i]);
        }
        return hits.length ? hits.join(" or ") : null;
      }

      /** A throwaway element the engine will compute a colour on. */
      function colorResolver() {
        var probe = document.createElement("span");
        probe.style.cssText = "position:absolute;left:-9999px;top:0;width:0;height:0";
        document.body.appendChild(probe);
        return {
          resolve: function (v) {
            probe.style.color = "";
            probe.style.color = v;
            /* AN INVALID VALUE IS NOT A MATCH, and without this line it is the
               most common one. A design system's tokens are mostly not
               colours — `--shadow-xs`, `--s-5`, radii, durations — and CSS
               DISCARDS an assignment it cannot parse, leaving `color` unset,
               which then computes to the INHERITED text colour. That is
               usually the very colour being looked up, so every non-colour
               token matched: driven in a real browser the answer came back
               "text colour is --s-5 or --shadow-xs or --shadow-2xl"
               (2026-09-03). An assignment that did not stick leaves
               `style.color` empty, and that is the test. */
            if (!probe.style.color) return null;
            return window.getComputedStyle(probe).color;
          },
          done: function () { if (probe.parentNode) probe.parentNode.removeChild(probe); },
        };
      }

      function styleOf(el) {
        var cs = window.getComputedStyle(el);
        var s = {
          display: cs.display,
          padding: sides(cs, "padding"),
          margin: sides(cs, "margin"),
        };
        if (cs.position && cs.position !== "static") s.position = cs.position;
        if (cs.gap && cs.gap !== "normal" && cs.gap !== "0px") s.gap = cs.gap;
        /* A GRID IS NOT A FLEX ROW, and the first version told it that it was:
           it reported flexDirection/justifyContent for `display: grid` too, so
           a three-column card grid arrived described as `flexDirection: row`
           (seen on a real page, 2026-09-03) — noise on a good day and a wrong
           mental model on a bad one. The property that actually answers "why
           are there three of these across" is the track list. */
        if (cs.display === "grid" || cs.display === "inline-grid") {
          s.gridTemplateColumns = cs.gridTemplateColumns;
          s.alignItems = cs.alignItems;
          s.justifyItems = cs.justifyItems;
        } else if (cs.display === "flex" || cs.display === "inline-flex") {
          s.flexDirection = cs.flexDirection;
          s.alignItems = cs.alignItems;
          s.justifyContent = cs.justifyContent;
        }
        s.fontSize = cs.fontSize;
        if (cs.fontWeight && cs.fontWeight !== "400") s.fontWeight = cs.fontWeight;
        s.color = readableColor(cs.color);
        s.border = borderOf(cs);
        // Its OWN background when it paints one; otherwise the ground it sits
        // on, named as such. "transparent" alone is a dead end — it says the
        // element paints nothing without saying what shows through.
        if (cs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) {
          s.background = readableColor(cs.backgroundColor);
        } else {
          /* SAID EITHER WAY, never skipped. The first version set this only
             when it found a ground, so the field was simply absent — which
             reads as a picker that forgot, not as an answer. Both cases ARE
             answers, and the second one is the more interesting: measured on a
             real page (2026-09-03, nesting depth 7 against a walk limit of 12,
             so nothing to do with the walk) every ancestor up to <html>
             computed to transparent. Nothing in that app painted the page at
             all. For a report that opens "in dark mode", that is the single
             most useful sentence the payload could carry. */
          var ground = groundOf(el);
          s.background = ground
            ? "none, sits on " + ground
            : "none — and nothing up the tree paints one either, so the page is showing the browser default";
        }
        if (cs.borderRadius && cs.borderRadius !== "0px") s.borderRadius = cs.borderRadius;
        // The SIZE it actually came out at. "too wide", "too small", "why is
        // this stretching" are all questions about a number the browser has
        // and the stylesheet does not — a width of `auto` in the CSS is 1152px
        // on screen, and only one of those two is what the owner is looking at.
        var r = el.getBoundingClientRect();
        s.size = Math.round(r.width) + " x " + Math.round(r.height) + " px";

        /* Name the token behind each colour we just reported, where one owns
           it. This is the line that ends the "which custom property is this?"
           hunt — and it is added LAST so that a design system we cannot read
           costs nothing but a missing line. */
        var names = tokenNames(cs);
        if (names.length) {
          var probe = colorResolver();
          try {
            var from = [];
            var t;
            if ((t = tokensFor(cs, names, cs.color, probe.resolve))) from.push("text colour is " + t);
            // Only when there IS a border. An element with none still computes
            // a border-color, and naming the token behind an edge nobody can
            // see is an answer to a question no one asked.
            if (s.border !== "none" &&
                (t = tokensFor(cs, names, cs.borderTopColor, probe.resolve))) {
              from.push("border colour is " + t);
            }
            if ((t = tokensFor(cs, names, cs.backgroundColor, probe.resolve))) from.push("background is " + t);
            if (from.length) s.fromTokens = from.join(", ");
          } finally {
            // The probe is a real node in the app's own document; leaving one
            // behind per click would be this file inventing UI, which is the
            // one thing it must never do.
            probe.done();
          }
        }
        return s;
      }

      function parentOf(el) {
        var p = el.parentElement;
        if (!p || p === document.body) return null;
        var cs = window.getComputedStyle(p);
        var out = {
          tag: p.tagName.toLowerCase(),
          classes: classList(p).slice(0, 3),
          display: cs.display,
          padding: sides(cs, "padding"),
        };
        if (cs.gap && cs.gap !== "normal") out.gap = cs.gap;
        /* The same split styleOf makes, and it was missed here first: a parent
           reporting `display: grid` alongside `flexDirection: row` is a
           contradiction the agent has to resolve before it can use either.
           Caught on the live site, on a card whose container is a 3-up grid
           (2026-09-03) — the element was described correctly and its parent
           was not, which is the harder half to notice. */
        if (cs.display === "grid" || cs.display === "inline-grid") {
          out.gridTemplateColumns = cs.gridTemplateColumns;
          out.alignItems = cs.alignItems;
          out.justifyItems = cs.justifyItems;
        } else if (cs.display === "flex" || cs.display === "inline-flex") {
          out.flexDirection = cs.flexDirection;
          out.alignItems = cs.alignItems;
          out.justifyContent = cs.justifyContent;
        }
        return out;
      }

      /** Light or dark, and how it was decided. */
      function themeOf() {
        var root = document.documentElement;
        var stamped = root.getAttribute("data-theme");
        if (stamped) return stamped + " (set on <html>)";
        if (root.className && /\bdark\b/.test(root.className)) return "dark (class on <html>)";
        var m = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
        return (m && m.matches ? "dark" : "light") + " (from the browser preference)";
      }

      /** Runs one of the readers above, and gives up quietly. The console
       *  line is for us; the null is what keeps the pick working. */
      function safely(fn, el) {
        try { return fn(el); }
        catch (e) { console.debug("picker: could not measure", e); return null; }
      }

      function describe(el) {
        var r = el.getBoundingClientRect();
        var attrs = {};
        var KEEP = ["href", "type", "name", "placeholder", "aria-label", "data-modal",
                    "hx-get", "hx-post", "hx-delete", "hx-put", "hx-target", "aria-current"];
        for (var i = 0; i < KEEP.length; i++) {
          var v = el.getAttribute(KEEP[i]);
          if (v) attrs[KEEP[i]] = v.slice(0, 120);
        }
        // Own text first — a wrapper's textContent belongs to its children and
        // naming it points the agent at the wrong element.
        var own = "";
        for (var n = 0; n < el.childNodes.length; n++) {
          if (el.childNodes[n].nodeType === 3) own += el.childNodes[n].nodeValue;
        }
        return {
          tag: el.tagName.toLowerCase(),
          id: el.id || null,
          classes: classList(el),
          component: componentOf(el),
          text: (own.trim() || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 160),
          section: sectionOf(el),
          path: pathOf(el),
          attrs: attrs,
          // THE MEASUREMENTS ARE A BONUS AND MUST NEVER COST THE SELECTION.
          // Everything above is what makes a pick work at all; these two only
          // make the answer better. getComputedStyle runs against whatever the
          // app rendered — an <svg> child, a detached node, a browser we have
          // not met — and a throw here would reach onClick, skip send("picked")
          // and leave the picker looking dead with nothing in the chat. Losing
          // the numbers is a worse prompt; losing the throw is a broken feature.
          styles: safely(styleOf, el),
          parent: safely(parentOf, el),
          // WHICH THEME THE READER IS LOOKING AT. Every colour above is the
          // value for THIS theme and no other, so a payload that omits it hands
          // the agent numbers with no idea which half of the stylesheet
          // produced them. The first real report against this feature opened
          // with "in dark mode" and nothing in the payload could confirm or
          // contradict it. An explicit choice on <html> wins; otherwise the
          // browser's own preference is what the page is honouring.
          theme: safely(themeOf, el),
          rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
          viewport: { w: window.innerWidth, h: window.innerHeight },
          url: location.pathname + location.search,
        };
      }

      function paint(el) {
        ensureChrome();
        var r = el.getBoundingClientRect();
        styles(box, {
          display: "block",
          left: r.left + "px", top: r.top + "px",
          width: r.width + "px", height: r.height + "px",
        });
        tag.textContent = label(el);
        tag.style.display = "block";
        // Above the box, unless there is no room, in which case inside it.
        var ty = r.top - 20;
        styles(tag, { left: Math.max(2, r.left) + "px", top: (ty < 2 ? r.top + 2 : ty) + "px" });
      }

      function clear() {
        if (box) box.style.display = "none";
        if (tag) tag.style.display = "none";
      }

      function send(type, payload) {
        if (!parentOrigin) return;
        try {
          parent.postMessage(
            { source: "pabbly-app", type: type, payload: payload || null },
            parentOrigin,
          );
        } catch (e) { /* the parent went away */ }
      }

      /* Elements a person does not MEAN when they click them. Clicking the
         words on a button means the button; clicking the icon inside it means
         the button too. Reporting the <span> or the <svg> is technically what
         was under the pointer and is the wrong answer — it carries none of the
         attributes that identify the control, and it is not what anyone would
         name when describing the change they want.
         Verified with a real click in a real browser: the first version
         reported {tag:"span", attrs:{}} for a click on "New item". */
      var HOLLOW = /^(span|svg|use|path|em|strong|b|i|small|img)$/i;

      function meaningful(el) {
        var node = el;
        var hops = 0;
        while (node && node !== document.body && hops < 4) {
          if (!HOLLOW.test(node.tagName)) return node;
          var parent = node.parentElement;
          if (!parent) return node;
          // A classed span is a component in its own right (.badge, .chip),
          // so it is meaningful even though the tag is not.
          if (classList(node).length && !/^(svg|use|path)$/i.test(node.tagName)) return node;
          node = parent;
          hops++;
        }
        return node || el;
      }

      function targetFrom(e) {
        var el = e.target;
        if (!el || el.nodeType !== 1) return null;
        if (el === box || el === tag) return null;
        return meaningful(el);
      }

      function onMove(e) {
        if (!on) return;
        var el = targetFrom(e);
        if (el) paint(el);
      }

      function onClick(e) {
        if (!on) return;
        var el = targetFrom(e);
        if (!el) return;
        // The whole point is that this click does NOT do what it normally does.
        e.preventDefault();
        e.stopPropagation();
        send("picked", describe(el));
      }

      function onKey(e) {
        if (on && e.key === "Escape") setMode(false);
      }

      function setMode(next) {
        if (on === next) return;
        on = next;
        document.documentElement.style.cursor = on ? "crosshair" : "";
        if (!on) clear();
        send(on ? "picker-on" : "picker-off");
      }

      // CAPTURE phase for the click: an app's own handlers and htmx both listen
      // in the bubble phase, so a listener there would fire AFTER the app had
      // already navigated or swapped the element out from under the selection.
      document.addEventListener("mousemove", onMove, true);
      document.addEventListener("click", onClick, true);
      document.addEventListener("keydown", onKey, true);
      window.addEventListener("scroll", function () { if (on) clear(); }, true);
      window.addEventListener("resize", function () { if (on) clear(); });

      window.addEventListener("message", function (e) {
        var d = e.data;
        if (!d || d.source !== "pabbly-studio") return;
        // Reply only to whoever asked, never to "*".
        parentOrigin = e.origin;
        if (d.type === "picker") setMode(!!d.on);
        else if (d.type === "ping") send("ready");
      });

      // Announce once, so the builder can enable its Edit control only for an
      // app whose frozen layer is new enough to answer. An older app simply
      // never sends this, and the builder leaves the button off rather than
      // offering something that would do nothing.
      try {
        parent.postMessage({ source: "pabbly-app", type: "ready", payload: null }, "*");
      } catch (e) { /* not framed, or blocked */ }
    },
  });

  /* ================================================================ *
   * motion — NOT HERE. On htmx-v5 the app owns every animation: keyframes
   * and transitions in public/app.css, the motion library or an observer of
   * its own in public/app.js. v4's vocabulary (a reveal attribute, a
   * stagger, a counter, a marquee, a parallax, a typewriter) and its spring
   * were removed from this copy on 2026-09-17, not disabled — there is no
   * code path in this file that animates on the app's behalf. Two helpers
   * the accordion and the charts still read stay:
   * ================================================================ */

  /* "Render the final state, do not move": the visitor's reduced-motion
     preference, or html[data-motion="off"] — the switch the pixel gate sets
     so a page can be photographed still. */
  function motionOff() {
    return prefersReducedMotion() || document.documentElement.getAttribute("data-motion") === "off";
  }

  /** True once per (element, armer): the first call claims it, later ones see it taken. */
  function claim(el, name) {
    var have = (el.getAttribute("data-armed") || "").split(/\s+/).filter(Boolean);
    if (have.indexOf(name) !== -1) return false;
    have.push(name);
    el.setAttribute("data-armed", have.join(" "));
    return true;
  }

  /* ================================================================ *
   * inview + swapped — the MECHANISM the app animates with.
   *
   *   app:inview    a CustomEvent dispatched ONCE on any element carrying
   *                 data-inview, the first time it enters the viewport
   *                 (IntersectionObserver, threshold 0; unobserved as it
   *                 fires). Re-armed for content htmx swaps in, so a list
   *                 fetched later gets its event too. The element's own
   *                 app.js listens and decides what, if anything, moves.
   *   app:swapped   a CustomEvent on document after every htmx afterSettle,
   *                 with { target } in detail — where the app re-arms
   *                 whatever it set up on first paint.
   *
   * No threshold the app cannot change (data-inview-margin="0px 0px -10%"
   * sets the root margin), no class added, no style written: an element
   * without a listener is an element nothing happens to. A browser without
   * IntersectionObserver fires the event at arm time, so nothing an app
   * gates on it can be left waiting.
   * ================================================================ */
  var inviewObservers = {};
  function armInview(root) {
    var els = [];
    if (root && root.nodeType === 1 && root.matches && root.matches("[data-inview]")) els.push(root);
    if (root && root.querySelectorAll) els = els.concat($$("[data-inview]", root));
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!claim(el, "inview")) continue;
      if (typeof IntersectionObserver !== "function") { fireInview(el); continue; }
      var margin = el.getAttribute("data-inview-margin") || "0px";
      var obs = inviewObservers[margin];
      if (!obs) {
        obs = inviewObservers[margin] = new IntersectionObserver(function (entries) {
          for (var k = 0; k < entries.length; k++) {
            if (!entries[k].isIntersecting) continue;
            obs.unobserve(entries[k].target);
            fireInview(entries[k].target);
          }
        }, { threshold: 0, rootMargin: margin });
      }
      obs.observe(el);
    }
  }
  function fireInview(el) {
    if (el.hasAttribute("data-inview-fired")) return;
    el.setAttribute("data-inview-fired", "");
    el.dispatchEvent(new CustomEvent("app:inview", { bubbles: true }));
  }

  ENHANCERS.push({
    name: "inview",
    init: function () {
      document.body.addEventListener("htmx:load", function (e) {
        armInview((e.detail && e.detail.elt) || e.target || document);
      });
      document.body.addEventListener("htmx:afterSettle", function (e) {
        document.dispatchEvent(new CustomEvent("app:swapped", { detail: { target: e.target || null } }));
      });
    },
    swap: function (root) { armInview(root); },
  });

  /* ================================================================ *
   * charts — <canvas data-chart="bar|line|doughnut|pie|…"> drawn by a
   * vendored library from data attributes, in the app's own colours.
   *
   * WHY A LIBRARY, AND WHY ATTRIBUTES. Measured 2026-09-12 on two apps built
   * from one prompt: ours hand-built a bar chart from six pale tracks and an
   * accent bar sized by an inline height, and three months with no spend
   * rendered as three full-height pale blocks — unreadable. The reference
   * builder's page had a real chart with a baseline, axis labels and
   * gridlines, and a donut with a different colour per category. A chart is a
   * thing a tested library does well and a page of divs does badly — so the
   * platform ships Chart.js (public/chart.min.js) and the APP WRITES DATA,
   * never chart code:
   *
   *   <div class="chart">
   *     <canvas data-chart="bar" data-labels='["Apr","May","Jun"]'
   *             data-values='[0,1327,880]' data-format="currency"></canvas>
   *   </div>
   *
   *   data-chart     bar | hbar | line | area | doughnut | pie | radar | polarArea
   *   data-labels    JSON array of category names
   *   data-values    JSON array of numbers — ONE series
   *   data-series    JSON array of {label, values} — several series (legend on)
   *   data-format    number (default) | currency | percent   how values read
   *   data-currency  ISO code for currency formatting (default USD)
   *   data-legend    "false" to hide the library's legend (an HTML .chart-legend
   *                  sits beside the chart instead); "true" to force it
   *   data-stacked   stack the series (bar, line)
   *   data-per-point one colour PER BAR on a single-series bar — for a chart
   *                  by CATEGORY whose rows carry matching .dot.cN marks
   *
   * THE LIBRARY IS LAZY-LOADED. It is 200 KB and most pages have no chart, so
   * no layout links it: the first <canvas data-chart> met injects ONE script
   * tag and every chart waits on it; a page with no chart never fetches it.
   *
   * COLOUR AND TYPE ARE THE APP'S, READ AT RENDER TIME. Series colours are the
   * six --chart-N tokens theme.css writes (the brand and five relatives round
   * the wheel, each readable on the page and the card in both modes), grid
   * lines are --border, the baseline --border-strong, ticks --muted, labels in
   * --font-mono and --font-body — all read off the canvas with
   * getComputedStyle, so a section that remaps a token paints its chart to
   * match. And they are read AGAIN when the theme flips: a MutationObserver on
   * <html> rebuilds every chart on a data-theme change, so a dark page gets
   * dark ticks and grid rather than the light ones frozen in at first paint.
   *
   * A BAD ATTRIBUTE IS ONE SKIPPED CHART, LOGGED. JSON that does not parse, a
   * type the library does not know, a values array that is not numbers — each
   * is warned to the console with the element and marked data-chart-error;
   * nothing throws, the canvas stays blank, and the rest of the page is
   * untouched.
   *
   * DESTROYED WITH ITS CANVAS. htmx swapping a fragment out removes the canvas
   * but not the instance the library holds for it (a ResizeObserver and a
   * reference to the element), so htmx:beforeCleanupElement destroys every
   * chart under the node going out — or a page that polls a card leaks one
   * chart per tick.
   * ================================================================ */
  var CHART_SRC = "/static/chart.min.js";
  var CHART_SELECTOR = "canvas[data-chart]";
  var CHART_TYPES = { bar: "bar", hbar: "bar", line: "line", area: "line", doughnut: "doughnut", pie: "pie", radar: "radar", polarArea: "polarArea" };
  var chartWaiting = null;

  /** Run cb with the library — now if it is here, after one injected script if not. */
  function withChartLib(cb) {
    if (window.Chart) { cb(window.Chart); return; }
    if (chartWaiting) { chartWaiting.push(cb); return; }
    chartWaiting = [cb];
    var s = document.createElement("script");
    s.src = CHART_SRC;
    s.async = true;
    s.onload = function () {
      var q = chartWaiting || [];
      chartWaiting = null;
      for (var i = 0; i < q.length; i++) {
        try { q[i](window.Chart); } catch (e) { if (window.console && console.warn) console.warn("[chart] render failed", e); }
      }
    };
    s.onerror = function () {
      chartWaiting = null;
      if (window.console && console.warn) console.warn("[chart] " + CHART_SRC + " did not load; charts on this page are blank");
    };
    (document.head || document.body).appendChild(s);
  }

  /** A token's value where the canvas sits; `fallback` when theme.css never wrote it. */
  function chartToken(el, name, fallback) {
    var v = "";
    try { v = getComputedStyle(el).getPropertyValue(name).trim(); } catch (e) { /* detached */ }
    return v || fallback;
  }

  /** #rrggbb → rgba(r,g,b,a); anything else is returned as it came. */
  function withAlpha(colour, a) {
    var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
    if (!m) return colour;
    return "rgba(" + parseInt(m[1], 16) + "," + parseInt(m[2], 16) + "," + parseInt(m[3], 16) + "," + a + ")";
  }

  function chartJson(el, name) {
    var raw = el.getAttribute(name);
    if (raw === null || raw === "") return undefined;
    try { return JSON.parse(raw); } catch (e) { throw new Error(name + " is not valid JSON"); }
  }

  function chartNumbers(list, name) {
    if (!Array.isArray(list)) throw new Error(name + " must be a JSON array");
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var n = list[i] === null ? null : Number(list[i]);
      if (n !== null && !isFinite(n)) throw new Error(name + "[" + i + "] is not a number: " + JSON.stringify(list[i]));
      out.push(n);
    }
    return out;
  }

  /** How a value reads, in the tooltip and on the axis. A whole number is
   *  written whole — "$1,327", not "$1,327.00" on every tick — and a
   *  fraction keeps two places. */
  function chartFormatter(kind, currency, compact) {
    var hasIntl = typeof Intl === "object" && Intl.NumberFormat;
    function make(fraction) {
      var opts = { minimumFractionDigits: 0, maximumFractionDigits: fraction };
      if (compact) opts.notation = "compact";
      if (kind === "currency") { opts.style = "currency"; opts.currency = currency || "USD"; }
      try { if (hasIntl) return new Intl.NumberFormat(undefined, opts); } catch (e) { /* an unknown currency code */ }
      return { format: function (n) { return String(Math.round(n * 100) / 100); } };
    }
    var whole = make(0);
    var frac = make(2);
    return function (n) {
      if (n === null || n === undefined || !isFinite(n)) return "";
      var s = (n === Math.round(n) ? whole : frac).format(n);
      return kind === "percent" ? s + "%" : s;
    };
  }

  /** The library config for one canvas, from its attributes and its tokens. */
  function chartConfig(el) {
    var kind = el.getAttribute("data-chart") || "";
    var type = CHART_TYPES[kind];
    if (!type) throw new Error("data-chart=" + JSON.stringify(kind) + " is not a chart type (bar, hbar, line, area, doughnut, pie, radar, polarArea)");

    var labels = chartJson(el, "data-labels") || [];
    if (!Array.isArray(labels)) throw new Error("data-labels must be a JSON array");
    var series = chartJson(el, "data-series");
    var values = chartJson(el, "data-values");
    if (!series && !values) throw new Error("a chart needs data-values or data-series");
    if (series) {
      if (!Array.isArray(series) || !series.length) throw new Error("data-series must be a non-empty JSON array of {label, values}");
      series = series.map(function (s, i) {
        if (!s || typeof s !== "object") throw new Error("data-series[" + i + "] must be {label, values}");
        return { label: String(s.label || ""), values: chartNumbers(s.values, "data-series[" + i + "].values") };
      });
    } else {
      series = [{ label: el.getAttribute("data-label") || "", values: chartNumbers(values, "data-values") }];
    }

    var colours = [];
    for (var i = 1; i <= 6; i++) colours.push(chartToken(el, "--chart-" + i, chartToken(el, "--accent", "currentColor")));
    var ink = chartToken(el, "--ink", "currentColor");
    var muted = chartToken(el, "--muted", ink);
    var border = chartToken(el, "--border", withAlpha(ink, 0.12));
    var borderStrong = chartToken(el, "--border-strong", border);
    var surface = chartToken(el, "--surface", chartToken(el, "--canvas", "transparent"));
    var canvas = chartToken(el, "--canvas", surface);
    var fontBody = chartToken(el, "--font-body", "system-ui, sans-serif");
    var fontMono = chartToken(el, "--font-mono", "ui-monospace, monospace");

    var round = type === "doughnut" || type === "pie" || type === "polarArea";
    var perPoint = round || (type === "bar" && series.length === 1 && el.hasAttribute("data-per-point"));
    var horizontal = kind === "hbar";
    var filled = kind === "area";
    var stacked = el.hasAttribute("data-stacked");
    var format = el.getAttribute("data-format") || "number";
    var currency = el.getAttribute("data-currency") || undefined;
    var full = chartFormatter(format, currency, false);
    var max = 0;
    for (var s = 0; s < series.length; s++) for (var v = 0; v < series[s].values.length; v++) max = Math.max(max, Math.abs(series[s].values[v] || 0));
    var tick = chartFormatter(format, currency, max >= 10000);

    var datasets = series.map(function (s, i) {
      var c = colours[i % colours.length];
      var d = { label: s.label, data: s.values };
      if (perPoint) {
        d.backgroundColor = s.values.map(function (_, j) { return colours[j % colours.length]; });
        /* A 2px gap in the surface colour between slices, and no outline on bars. */
        d.borderColor = round ? surface : "transparent";
        d.borderWidth = round ? 2 : 0;
      } else if (type === "line") {
        d.borderColor = c;
        d.backgroundColor = filled ? withAlpha(c, 0.15) : c;
        d.fill = filled ? "origin" : false;
        d.borderWidth = 2;
        d.tension = 0.3;
        d.pointRadius = s.values.length > 30 ? 0 : 3;
        d.pointHoverRadius = 5;
        d.pointBackgroundColor = c;
      } else if (type === "radar") {
        d.backgroundColor = withAlpha(c, 0.15);
        d.borderColor = c;
        d.borderWidth = 2;
        d.pointBackgroundColor = c;
      } else {
        d.backgroundColor = c;
        d.borderColor = "transparent";
        d.borderWidth = 0;
      }
      if (type === "bar") {
        /* The mark spec: a rounded data end anchored to a flat baseline, never
           a full-width slab. */
        d.borderRadius = 4;
        d.maxBarThickness = 48;
        d.categoryPercentage = 0.7;
        d.barPercentage = series.length > 1 ? 0.9 : 0.8;
      }
      return d;
    });

    var legendAttr = el.getAttribute("data-legend");
    var legend = legendAttr === "false" ? false : legendAttr === "true" ? true : round || series.length > 1;

    var tickFont = { family: fontMono, size: 11 };
    var valueAxis = {
      beginAtZero: true,
      grid: { color: border, drawTicks: false },
      border: { display: false },
      ticks: { color: muted, font: tickFont, padding: 6, maxTicksLimit: 6, callback: function (v) { return tick(v); } },
      stacked: stacked,
    };
    var categoryAxis = {
      grid: { display: false },
      /* THE BASELINE: the category axis keeps its line, so a zero is a bar
         that stops at a visible floor rather than a gap in a row of bars. */
      border: { display: true, color: borderStrong, width: 1 },
      ticks: { color: muted, font: tickFont, padding: 6, autoSkip: true, maxRotation: 0 },
      stacked: stacked,
    };

    var options = {
      responsive: true,
      maintainAspectRatio: false,
      animation: motionOff() ? false : { duration: 500 },
      indexAxis: horizontal ? "y" : "x",
      font: { family: fontBody },
      color: ink,
      interaction: { intersect: false, mode: round ? "nearest" : "index" },
      plugins: {
        legend: {
          display: legend,
          position: "bottom",
          labels: { color: ink, font: { family: fontBody, size: 12 }, boxWidth: 8, boxHeight: 8, usePointStyle: true, pointStyle: "circle", padding: 14 },
        },
        tooltip: {
          backgroundColor: ink,
          titleColor: canvas,
          bodyColor: canvas,
          titleFont: { family: fontBody, size: 12 },
          bodyFont: { family: fontMono, size: 12 },
          padding: 10,
          cornerRadius: 6,
          displayColors: series.length > 1 || perPoint,
          boxPadding: 4,
          callbacks: {
            label: function (item) {
              var label = item.dataset.label ? item.dataset.label + ": " : "";
              var n = round ? item.parsed : horizontal ? item.parsed.x : item.parsed.y;
              if (type === "radar") n = item.parsed.r;
              return label + full(n);
            },
          },
        },
      },
    };
    if (type === "radar" || type === "polarArea") {
      options.scales = { r: { grid: { color: border }, angleLines: { color: border }, ticks: { color: muted, backdropColor: "transparent", font: { family: fontMono, size: 10 } }, pointLabels: { color: ink, font: { family: fontBody, size: 12 } } } };
    } else if (!round) {
      options.scales = horizontal ? { x: valueAxis, y: categoryAxis } : { x: categoryAxis, y: valueAxis };
    }
    if (type === "doughnut") options.cutout = "68%";

    return { type: type, data: { labels: labels, datasets: datasets }, options: options };
  }

  function destroyChart(el) {
    var inst = el.__chart || (window.Chart && window.Chart.getChart ? window.Chart.getChart(el) : null);
    if (inst) { try { inst.destroy(); } catch (e) { /* already gone */ } }
    el.__chart = null;
  }

  /** Draw (or redraw) one canvas. Never throws: a fault is logged and marked. */
  function renderChart(el, Chart) {
    try {
      var cfg = chartConfig(el);
      destroyChart(el);
      el.__chart = new Chart(el, cfg);
      el.removeAttribute("data-chart-error");
    } catch (e) {
      el.setAttribute("data-chart-error", String((e && e.message) || e));
      if (window.console && console.warn) console.warn("[chart] skipped", e && e.message, el);
    }
  }

  /* ONLY A CANVAS THAT SPEAKS OUR VOCABULARY IS OURS. An app built before
     this armer existed loaded Chart.js itself and used data-chart="{json}"
     for its OWN config; the first pass here claimed those canvases, failed
     to parse the value, marked them data-chart-error and left the app's
     script to race it (measured on a real dashboard, 2026-09-12). A value
     that is not a bare WORD is somebody else's attribute: not claimed, not
     marked, not touched. A bare word that is not a type ("sunburst") is
     still ours — a typo the model can be told about, not a foreign config. */
  function ownsChart(el) {
    return /^[A-Za-z][A-Za-z0-9-]*$/.test(String(el.getAttribute("data-chart") || "").trim());
  }
  function chartTargets(root) {
    var list = [];
    if (root && root.nodeType === 1 && root.matches && root.matches(CHART_SELECTOR)) list.push(root);
    if (root && root.querySelectorAll) list = list.concat($$(CHART_SELECTOR, root));
    return list.filter(ownsChart);
  }

  /** Every unarmed chart under root is drawn once the library is here. */
  function armCharts(root) {
    var els = chartTargets(root || document).filter(function (el) { return claim(el, "chart"); });
    if (!els.length) return;
    withChartLib(function (Chart) {
      for (var i = 0; i < els.length; i++) {
        /* A canvas swapped out while the script was loading is not drawn. */
        if (document.body && document.body.contains(els[i])) renderChart(els[i], Chart);
      }
    });
  }

  /** Every chart on the page, redrawn with the tokens as they now compute. */
  function rerenderCharts() {
    if (!window.Chart) return;
    var els = $$(CHART_SELECTOR);
    for (var i = 0; i < els.length; i++) if (els[i].__chart) renderChart(els[i], window.Chart);
  }

  ENHANCERS.push({
    name: "charts",
    init: function () {
      document.body.addEventListener("htmx:load", function (e) {
        armCharts((e.detail && e.detail.elt) || e.target || document);
      });
      document.body.addEventListener("htmx:beforeCleanupElement", function (e) {
        var node = (e.detail && e.detail.elt) || e.target;
        if (!node || node.nodeType !== 1) return;
        var gone = chartTargets(node);
        for (var i = 0; i < gone.length; i++) destroyChart(gone[i]);
      });
      /* The theme flips one attribute on <html>; every colour a chart was
         painted with is a value read at render time, so it is read again. */
      if (window.MutationObserver) {
        new MutationObserver(rerenderCharts).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      }
    },
    swap: function (root) { armCharts(root); },
  });

  // For an app that inserts a chart by hand (not through htmx): window.renderCharts(node).
  window.renderCharts = armCharts;

  /* ================================================================ *
   * photos — an image with no picture gets a real photograph
   * (2026-09-28).
   *
   * A product row in the app's database can hold an empty image, the
   * string "photo: <words>", or a URL that no longer answers — and every
   * one of those used to render as a broken box. Here each becomes
   * /__photo?q=<words>, which the frozen server answers with a real
   * photograph — shipped with the app, or fetched and held in memory
   * (src/lib/photo.ts). Three cases, each healed ONCE:
   *   - an <img> with no src (or src="") and a data-photo or alt text;
   *   - an <img src="photo: <words>">;
   *   - an <img> whose picture failed to load, retried with its
   *     data-photo or alt text as the words.
   * If /__photo has nothing (the platform has not switched it on for this
   * app, or no photograph matches), the image is left as it is — never
   * a second retry, never a loop.
   *
   * NEVER TOUCHED: data-no-heal; an icon (a width or height attribute
   * under 48); an aria-hidden image with no data-photo (decoration); a
   * hidden image; an image in a form that holds a file input or one whose
   * id or class says "preview" (the upload preview waiting for its file);
   * an avatar / profile / headshot without data-photo (a person is never
   * guessed from a name); a srcset, data-src or data-srcset (the picture
   * is coming another way); a data: or blob: source; an image inside
   * <picture>, whose sources would override the fix. An app that never uses photographs sees no
   * change: nothing matches, nothing is written.
   * ================================================================ */
  var PHOTO_PATH = "/__photo";
  function photoWords(raw) {
    var s = String(raw || "").replace(/^\s*photo:\s*/i, "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    if (s.length > 80) {
      s = s.slice(0, 81);
      var sp = s.lastIndexOf(" ");
      s = (sp > 3 ? s.slice(0, sp) : s.slice(0, 80)).replace(/\s+$/, "");
    }
    return s.length >= 3 ? s : "";
  }
  function photoSkip(img) {
    if (!img || img.tagName !== "IMG") return true;
    if (img.hasAttribute("data-no-heal") || img.hasAttribute("data-photo-healed")) return true;
    var w = Number(img.getAttribute("width")) || 0;
    var h = Number(img.getAttribute("height")) || 0;
    if ((w && w < 48) || (h && h < 48)) return true;
    if (img.getAttribute("aria-hidden") === "true" && !img.hasAttribute("data-photo")) return true;
    if (img.hidden || closest(img, "[hidden]")) return true;
    if (img.parentNode && img.parentNode.tagName === "PICTURE") return true;
    var named = (img.id || "") + " " + (img.getAttribute("class") || "");
    if (/preview/i.test(named)) return true;
    /* A person's picture is never guessed from their name: a stranger's face
       under a real user's name is a lie the page tells. data-photo opts in. */
    if (/avatar|profile|headshot/i.test(named) && !img.hasAttribute("data-photo")) return true;
    var form = closest(img, "form");
    if (form && form.querySelector('input[type="file"]')) return true;
    return false;
  }
  function healPhoto(img, raw) {
    var words = photoWords(raw);
    if (!words) return false;
    img.setAttribute("data-photo-healed", "");
    var w = Number(img.getAttribute("width")) || 0;
    var h = Number(img.getAttribute("height")) || 0;
    if (img.hasAttribute("srcset")) img.removeAttribute("srcset");
    img.setAttribute("src", PHOTO_PATH + "?q=" + encodeURIComponent(words) + "&o=" + (w && h && h > w ? "portrait" : "landscape"));
    return true;
  }
  /* Before load: an empty src, or the "photo:" string. */
  function healMissing(img) {
    if (photoSkip(img)) return;
    var src = img.getAttribute("src");
    if (src && /^\s*photo:/i.test(src)) { healPhoto(img, src); return; }
    if (src !== null && src.replace(/\s+/g, "") !== "") {
      /* Already broken before this script ran (it is deferred, so an early
         error event can pass unheard): complete with no pixels. An SVG can
         report no intrinsic width, so it is not judged this way. */
      if (img.complete && img.naturalWidth === 0 && !/^(data|blob):|\.svg(\?|#|$)/i.test(src)) healFailed(img);
      return;
    }
    /* A srcset carries the picture on its own, and data-src / data-srcset is
       a lazy loader about to set it — neither is an image with no picture. */
    if (img.getAttribute("srcset") || img.hasAttribute("data-src") || img.hasAttribute("data-srcset")) return;
    healPhoto(img, img.getAttribute("data-photo") || img.getAttribute("alt"));
  }
  /* After a failed load: once, by its own words. */
  function healFailed(img) {
    if (photoSkip(img)) return;
    var src = img.getAttribute("src") || "";
    if (/^(data|blob):/i.test(src)) return;
    if (src.indexOf(PHOTO_PATH) !== -1) { img.setAttribute("data-photo-healed", ""); return; }
    healPhoto(img, img.getAttribute("data-photo") || img.getAttribute("alt"));
  }
  function scanPhotos(root) {
    if (!root) return;
    if (root.tagName === "IMG") { healMissing(root); return; }
    if (!root.querySelectorAll) return;
    var imgs = root.querySelectorAll("img");
    for (var i = 0; i < imgs.length; i++) healMissing(imgs[i]);
  }

  ENHANCERS.push({
    name: "photos",
    init: function () {
      /* error does not bubble; the capture phase hears every image's. */
      document.addEventListener("error", function (e) {
        var t = e.target;
        if (t && t.tagName === "IMG") healFailed(t);
      }, true);
      document.body.addEventListener("htmx:afterSettle", function (e) {
        scanPhotos(e.target || document);
      });
      /* Images an app inserts by hand (a JSON-rendered list, a lazy card).
         Only the nodes in the record are looked at; our own src writes carry
         data-photo-healed and are skipped on the way back round. */
      if (window.MutationObserver) {
        new MutationObserver(function (records) {
          for (var r = 0; r < records.length; r++) {
            var rec = records[r];
            if (rec.type === "attributes") { if (rec.target.tagName === "IMG") healMissing(rec.target); continue; }
            for (var n = 0; n < rec.addedNodes.length; n++) {
              var node = rec.addedNodes[n];
              if (node.nodeType === 1) scanPhotos(node);
            }
          }
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
      }
    },
    swap: function (root) { scanPhotos(root); },
  });

  /* ================================================================ *
   * runner
   * One module throwing must not stop the rest — a broken tooltip is a
   * broken tooltip, not an app with no navigation.
   * ================================================================ */
  function run(hook, root) {
    for (var i = 0; i < ENHANCERS.length; i++) {
      var fn = ENHANCERS[i][hook];
      if (typeof fn !== "function") continue;
      try {
        fn(root || document);
      } catch (err) {
        if (window.console && console.warn) {
          console.warn("[design] " + ENHANCERS[i].name + "." + hook + " failed", err);
        }
      }
    }
  }

  function boot() {
    run("init", document);
    run("swap", document);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  document.body && document.body.addEventListener("htmx:afterSwap", function (e) {
    run("swap", e.target || document);
  });

  // body may not exist when this file is parsed; bind once it does.
  if (!document.body) {
    document.addEventListener("DOMContentLoaded", function () {
      document.body.addEventListener("htmx:afterSwap", function (e) {
        run("swap", e.target || document);
      });
    });
  }
})();
