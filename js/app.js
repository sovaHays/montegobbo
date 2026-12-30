(function () {
  "use strict";

  var data = window.MONTEGOBBO_DATA;
  if (!data) {
    return;
  }

  var VALID_PAGES = [
    "home",
    "cnap",
    "tck",
    "news",
    "residents",
    "board",
    "locations",
    "church",
    "hotel",
    "casino",
    "station",
    "cinema",
    "timeline"
  ];

  var PAGE_TO_GROUP = {
    cnap: "cnap",
    tck: "cnap",
    residents: "residents",
    board: "residents",
    locations: "locations",
    church: "locations",
    hotel: "locations",
    casino: "locations",
    station: "locations"
  };

  var PAGE_TITLES = {
    home: "Головна",
    cnap: "ЦНАП",
    tck: "ТЦК",
    news: "Вісник",
    residents: "Реєстр",
    board: "Дошка оголошень",
    locations: "Локації",
    church: "Церква",
    hotel: "Готель",
    casino: "Казино",
    station: "Вокзал",
    cinema: "Кінотеатр",
    timeline: "Літопис"
  };

  var state = {
    currentPage: "home",
    pageHistory: [],
    residentFilter: "all",
    residentSearch: "",
    boardFilter: "all",
    boardState: { custom: [], edited: {}, deletedIds: [] },
    editingBoardId: null,
    locationFilter: "all",
    mapFilter: "all",
    selectedMapId: "map-cnap",
    showMapLabels: true,
    syrnikPercent: 13,
    syrnikExcuseIdx: 0,
    candleCount: 47,
    lightboxItems: [],
    initialCnapResultHtml: "",
    lightboxIndex: 0,
    popupIndex: 0,
    popupTimerId: null,
    popupMuted: false
  };

  var revealObserver = null;
  var prefersReducedMotion = false;
  try {
    prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {
    prefersReducedMotion = false;
  }

  function showToast(message, type) {
    var container = qs("#toast-container");
    if (!container || !message) return;

    while (container.children.length >= 3) {
      container.removeChild(container.firstChild);
    }

    var toast = document.createElement("div");
    toast.className = "toast-item" + (type ? " is-" + type : "");
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(function () {
      toast.classList.add("is-leaving");
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 280);
    }, 3200);
  }

  var REVEAL_SELECTORS = [
    ".news-card",
    ".featured-news",
    ".resident-card",
    ".board-card",
    ".location-card",
    ".tck-raid-card",
    ".tck-poster-card",
    ".hotel-room-card",
    ".station-line-card",
    ".poster-card",
    ".video-card",
    ".timeline-card",
    ".subpage-gallery-card"
  ].join(", ");

  function setupScrollReveal() {
    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      revealObserver = null;
      return;
    }
    revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
  }

  function observeRevealItems(root) {
    var scope = root || document;
    var items = qsa(REVEAL_SELECTORS, scope);
    if (!items.length) return;

    items.forEach(function (el, idx) {
      if (el.classList.contains("is-visible")) return;
      if (!revealObserver) {
        el.classList.add("reveal-item", "is-visible");
        return;
      }
      var rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight - 20) {
        el.classList.add("reveal-item", "is-visible");
        return;
      }
      el.classList.add("reveal-item");
      el.style.setProperty("--reveal-delay", ((idx % 6) * 45) + "ms");
      revealObserver.observe(el);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  /* ===========================
     HASH MULTI-PAGE ROUTER
  =========================== */
  function resolvePageFromHash() {
    var raw = (window.location.hash || "").replace(/^#/, "").trim().toLowerCase();
    if (VALID_PAGES.indexOf(raw) !== -1) {
      return raw;
    }
    return "home";
  }

  function updateBackButton() {
    var btn = qs("#nav-back-btn");
    if (!btn) return;
    var hasBack = state.pageHistory.length > 0 || state.currentPage !== "home";
    btn.disabled = !hasBack;
    if (hasBack) {
      var prevPage = state.pageHistory.length > 0 ? state.pageHistory[state.pageHistory.length - 1] : "home";
      var prevTitle = PAGE_TITLES[prevPage] || "Головна";
      btn.title = "Назад: " + prevTitle;
      btn.setAttribute("aria-label", "Повернутися назад (" + prevTitle + ")");
    } else {
      btn.title = "На попередню сторінку";
      btn.setAttribute("aria-label", "Повернутися на попередню сторінку");
    }
  }

  function navigateTo(pageId, options) {
    var target = VALID_PAGES.indexOf(pageId) !== -1 ? pageId : "home";
    var opts = options || {};
    var prevPage = state.currentPage;

    if (!opts.isInit && !opts.isBack && prevPage && prevPage !== target) {
      state.pageHistory.push(prevPage);
      if (state.pageHistory.length > 30) {
        state.pageHistory.shift();
      }
    }

    state.currentPage = target;

    qsa(".page-view").forEach(function (sec) {
      var isTarget = sec.getAttribute("data-page") === target;
      sec.classList.toggle("is-active", isTarget);
    });

    qsa("[data-nav-link]").forEach(function (link) {
      link.classList.toggle("is-active", link.getAttribute("data-nav-link") === target);
    });

    var activeGroup = PAGE_TO_GROUP[target] || "";
    qsa("[data-nav-group]").forEach(function (grp) {
      grp.classList.toggle("is-active", grp.getAttribute("data-nav-group") === activeGroup);
    });

    if (document.activeElement && document.activeElement.closest(".dropdown-menu")) {
      document.activeElement.blur();
    }

    if (window.location.hash !== "#" + target) {
      try {
        if (!opts.isInit && !opts.isBack && !opts.fromHashChange) {
          history.pushState({ page: target }, "", "#" + target);
        } else {
          history.replaceState({ page: target }, "", "#" + target);
        }
      } catch (e) {
        window.location.hash = "#" + target;
      }
    }

    updateBackButton();

    if (!opts.isInit && prevPage && prevPage !== target) {
      resetTransientForms();
    }

    var activeSection = qs('.page-view[data-page="' + target + '"]');
    if (activeSection) {
      observeRevealItems(activeSection);
    }

    if (opts.scrollToId) {
      setTimeout(function () {
        var el = qs("#" + opts.scrollToId);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } else if (!opts.preserveScroll) {
      window.scrollTo(0, 0);
    }
  }

  /* ===========================
     RENDERING
  =========================== */
  function renderTicker() {
    var track = qs("#ticker-track");
    if (!track) return;
    var itemsHtml = data.tickerItems
      .map(function (item) {
        return '<span class="ticker-item">' + escapeHtml(item) + "</span>";
      })
      .join("");
    track.innerHTML = itemsHtml + itemsHtml;
  }

  function renderCnapServices() {
    var select = qs("#cnap-service");
    if (!select) return;
    select.innerHTML = data.cnapServices
      .map(function (srv) {
        return '<option value="' + escapeHtml(srv.id) + '">' + escapeHtml(srv.label) + "</option>";
      })
      .join("");
  }

  function renderNews() {
    var featuredSlot = qs("#featured-news-slot");
    var grid = qs("#news-grid");
    var f = data.featuredNews;

    if (featuredSlot && f) {
      featuredSlot.innerHTML =
        '<article class="featured-news">' +
          '<img class="featured-news-img" src="' + escapeHtml(f.image) + '" alt="' + escapeHtml(f.title) + '" data-open-img="' + escapeHtml(f.image) + '" data-img-title="' + escapeHtml(f.title) + '">' +
          '<div class="featured-news-body">' +
            '<div>' +
              '<div class="news-meta">' +
                '<span class="tag-badge tag-danger">' + escapeHtml(f.category) + "</span>" +
                "<span>" + escapeHtml(f.date) + "</span>" +
              "</div>" +
              "<h3>" + escapeHtml(f.title) + "</h3>" +
              "<p>" + escapeHtml(f.excerpt) + "</p>" +
            "</div>" +
            '<div class="news-card-foot">' +
              "<span>Автор: " + escapeHtml(f.author) + "</span>" +
              '<button type="button" class="link-btn" data-open-article="' + escapeHtml(f.id) + '">Читати повністю →</button>' +
            "</div>" +
          "</div>" +
        "</article>";
    }

    if (grid) {
      grid.innerHTML = data.news
        .map(function (item) {
          var badgeCls = item.sponsoredBy
            ? "tag-badge tag-warn"
            : (item.category && item.category.indexOf("РОЗШУК") !== -1 ? "tag-badge tag-danger" : "tag-badge");
          var imgCls = item.isPosterImage ? "news-card-img is-poster" : "news-card-img";
          var sponsoredHtml = item.sponsoredBy
            ? '<div class="news-sponsored-banner">💰 ' + escapeHtml(item.sponsoredBy) + "</div>"
            : "";
          return (
            '<article class="news-card">' +
              '<img class="' + imgCls + '" src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.title) + '" loading="lazy" data-open-img="' + escapeHtml(item.image) + '" data-img-title="' + escapeHtml(item.title) + '">' +
              '<div class="news-card-body">' +
                '<div class="news-meta">' +
                  '<span class="' + badgeCls + '">' + escapeHtml(item.category) + "</span>" +
                  "<span>" + escapeHtml(item.date) + "</span>" +
                "</div>" +
                sponsoredHtml +
                "<h4>" + escapeHtml(item.title) + "</h4>" +
                "<p>" + escapeHtml(item.excerpt) + "</p>" +
                '<div class="news-card-foot">' +
                  "<span>" + escapeHtml(item.author) + "</span>" +
                  '<button type="button" class="link-btn" data-open-article="' + escapeHtml(item.id) + '">Читати →</button>' +
                "</div>" +
              "</div>" +
            "</article>"
          );
        })
        .join("");
    }
  }

  function buildTrainRowsHtml() {
    return data.trainBoard
      .map(function (tr) {
        var statusCls = "status-" + tr.statusType;
        var stopsHtml = "";
        if (tr.stops && tr.stops.length) {
          stopsHtml =
            '<div class="train-stops">' +
            tr.stops
              .map(function (stopName, idx) {
                var isWip = tr.underConstruction && stopName.toLowerCase().indexOf("алькатрас") !== -1;
                var pill =
                  '<span class="train-stop-pill' +
                  (isWip ? " is-wip" : "") +
                  '">' +
                  escapeHtml(stopName) +
                  (isWip ? " 🚧" : "") +
                  "</span>";
                return (idx > 0 ? '<span class="train-stop-arrow" aria-hidden="true">→</span>' : "") + pill;
              })
              .join("") +
            "</div>";
        }
        return (
          '<div class="train-row">' +
            '<div class="train-row-top">' +
              '<span class="train-code">' + escapeHtml(tr.code) + "</span>" +
              '<span class="train-status ' + escapeHtml(statusCls) + '">' + escapeHtml(tr.status) + "</span>" +
            "</div>" +
            (tr.name ? '<div class="train-name">' + escapeHtml(tr.name) + "</div>" : "") +
            (stopsHtml || '<div class="train-route">' + escapeHtml(tr.route) + "</div>") +
            '<div class="train-plat">' + escapeHtml(tr.platform) + "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function renderTrainBoard() {
    var html = buildTrainRowsHtml();
    var sidebarRows = qs("#train-board-rows");
    var stationRows = qs("#station-board-rows");
    if (sidebarRows) sidebarRows.innerHTML = html;
    if (stationRows) stationRows.innerHTML = html;

    var routeSelect = qs("#ticket-route");
    if (routeSelect) {
      routeSelect.innerHTML = data.trainBoard
        .map(function (tr) {
          var suffix = tr.underConstruction ? " (поки будується — передзамовлення)" : "";
          return '<option value="' + escapeHtml(tr.code + " · " + tr.route) + '">' + escapeHtml(tr.code + " — " + tr.route + suffix) + "</option>";
        })
        .join("");
    }
  }

  function renderSyrnikBuilds() {
    var box = qs("#syrnik-builds");
    if (!box) return;
    box.innerHTML = data.syrnikBuilds
      .map(function (b) {
        return (
          '<div class="syrnik-build-item">' +
            "<span>" + escapeHtml(b.name) + "</span>" +
            "<strong>" + escapeHtml(b.progress) + "</strong>" +
          "</div>"
        );
      })
      .join("");
  }

  function renderResidents() {
    var grid = qs("#residents-grid");
    if (!grid) return;

    var query = state.residentSearch.trim().toLowerCase();
    var filtered = data.residents.filter(function (r) {
      var matchesGroup = state.residentFilter === "all" || r.group === state.residentFilter;
      var matchesSearch =
        !query ||
        r.name.toLowerCase().indexOf(query) !== -1 ||
        r.role.toLowerCase().indexOf(query) !== -1 ||
        r.bio.toLowerCase().indexOf(query) !== -1;
      return matchesGroup && matchesSearch;
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="cnap-placeholder"><p>Нікого з таким іменем не знайдено. Можливо, це ще один Вася?</p></div>';
      return;
    }

    grid.innerHTML = filtered
      .map(function (r) {
        var badgeClass = "resident-badge";
        if (r.group === "vasyas") badgeClass += " is-vasya";
        else if (r.group === "wanted") badgeClass += " is-wanted";
        else if (r.group === "founders") badgeClass += " is-founder";

        var mediaHtml = r.redacted
          ? '<div class="resident-redacted">' +
              '<span class="redacted-code">' + escapeHtml(r.code || "CLASSIFIED") + "</span>" +
              '<span class="redacted-sub">АВТОМАТИЧНО ЗАКРИТО АРХІВОМ МЕРІЇ</span>' +
            "</div>"
          : '<img src="' + escapeHtml(r.image) + '" alt="' + escapeHtml(r.name) + '" loading="lazy" data-open-img="' + escapeHtml(r.image) + '" data-img-title="' + escapeHtml(r.name) + '">';

        var actionBtn = r.hasLawyerAction
          ? '<button type="button" class="link-btn" data-open-goodman>⚖️ Відкрити візитівку адвоката</button>'
          : "";

        var mediaCls = r.isSkinPreview ? "resident-media is-skin-preview" : "resident-media";
        return (
          '<article class="resident-card">' +
            '<div class="' + mediaCls + '">' +
              mediaHtml +
              '<span class="' + badgeClass + '">' + escapeHtml(r.badge) + "</span>" +
            "</div>" +
            '<div class="resident-body">' +
              "<h3>" + escapeHtml(r.name) + "</h3>" +
              '<div class="resident-role">' + escapeHtml(r.role) + "</div>" +
              '<blockquote class="resident-quote">«' + escapeHtml(r.quote) + "»</blockquote>" +
              '<p class="resident-bio">' + escapeHtml(r.bio) + "</p>" +
              '<div class="resident-foot">' +
                "<span>" + escapeHtml(r.stats) + "</span>" +
                actionBtn +
              "</div>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
    observeRevealItems(grid);
  }

  var BOARD_CATEGORY_LABELS = {
    services: "Послуги",
    market: "Купівля / Продаж",
    events: "Події",
    urgent: "Терміново"
  };

  var BOARD_PIN_BY_CATEGORY = {
    services: "blue",
    market: "green",
    events: "gold",
    urgent: "red"
  };

  function loadBoardState() {
    try {
      var raw = localStorage.getItem("montegobbo_board_state");
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state.boardState = {
            custom: Array.isArray(parsed.custom) ? parsed.custom : [],
            edited: parsed.edited && typeof parsed.edited === "object" ? parsed.edited : {},
            deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : []
          };
          return;
        }
      }
      var legacyRaw = localStorage.getItem("montegobbo_board_posts");
      if (legacyRaw) {
        var legacy = JSON.parse(legacyRaw);
        if (Array.isArray(legacy)) {
          state.boardState.custom = legacy;
        }
      }
    } catch (e) {
      // ignore storage errors
    }
  }

  function saveBoardState() {
    try {
      localStorage.setItem("montegobbo_board_state", JSON.stringify(state.boardState));
    } catch (e) {
      // ignore storage errors
    }
  }

  function getAllBoardPosts() {
    var base = data.boardPosts || [];
    var combined = state.boardState.custom.concat(base);
    var deleted = state.boardState.deletedIds || [];
    var edited = state.boardState.edited || {};
    var result = [];

    for (var i = 0; i < combined.length; i++) {
      var p = combined[i];
      if (deleted.indexOf(p.id) !== -1) continue;
      var ov = edited[p.id];
      if (ov) {
        var merged = {};
        for (var k in p) {
          if (Object.prototype.hasOwnProperty.call(p, k)) merged[k] = p[k];
        }
        for (var ek in ov) {
          if (Object.prototype.hasOwnProperty.call(ov, ek)) merged[ek] = ov[ek];
        }
        result.push(merged);
      } else {
        result.push(p);
      }
    }
    return result;
  }

  function resetBoardFormMode() {
    state.editingBoardId = null;
    var form = qs("#board-form");
    var heading = qs("#board-form-heading");
    var submitBtn = qs("#board-submit-btn");
    var cancelBtn = qs("#cancel-board-edit-btn");
    if (form) form.reset();
    if (heading) heading.textContent = "📝 Нове оголошення на дошку міста";
    if (submitBtn) submitBtn.textContent = "📌 Прикріпити на дошку";
    if (cancelBtn) cancelBtn.hidden = true;
  }

  function renderBoard() {
    var grid = qs("#board-grid");
    var allPosts = getAllBoardPosts();

    var totalEl = qs("#board-total-count");
    var heroBoardEl = qs("#hero-board-count");
    if (totalEl) totalEl.textContent = String(allPosts.length);
    if (heroBoardEl) heroBoardEl.textContent = String(allPosts.length);

    if (!grid) return;

    var filtered = allPosts.filter(function (p) {
      return state.boardFilter === "all" || p.category === state.boardFilter;
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="cnap-placeholder"><p>У цій категорії поки що немає оголошень. Станьте першим!</p></div>';
      return;
    }

    grid.innerHTML = filtered
      .map(function (p) {
        var pinColor = p.pinColor || BOARD_PIN_BY_CATEGORY[p.category] || "blue";
        var actionHtml = "";
        if (p.actionType === "goodman") {
          actionHtml = '<button type="button" class="link-btn" data-open-goodman>' + escapeHtml(p.actionLabel || "Відкрити →") + "</button>";
        } else if (p.actionType === "page" && p.actionTarget) {
          actionHtml = '<a href="#' + escapeHtml(p.actionTarget) + '" class="inline-link">' + escapeHtml(p.actionLabel || "Перейти →") + "</a>";
        } else if (p.actionType === "loc" && p.actionTarget) {
          actionHtml = '<button type="button" class="link-btn" data-open-loc="' + escapeHtml(p.actionTarget) + '">' + escapeHtml(p.actionLabel || "Дивитись →") + "</button>";
        }

        var priceHtml = p.price
          ? '<div class="board-price">' + escapeHtml(p.price) + "</div>"
          : "";

        return (
          '<article class="board-card pin-' + escapeHtml(pinColor) + '">' +
            '<div class="board-card-top">' +
              '<span class="board-pin-dot pin-dot-' + escapeHtml(pinColor) + '" aria-hidden="true"></span>' +
              '<span class="tag-badge' + (p.category === "urgent" ? " tag-danger" : "") + '">' + escapeHtml(p.categoryLabel || BOARD_CATEGORY_LABELS[p.category] || "Оголошення") + "</span>" +
              '<span class="board-date">' + escapeHtml(p.date || "Щойно") + "</span>" +
              '<div class="board-card-controls">' +
                '<button type="button" class="board-icon-btn" data-edit-board="' + escapeHtml(p.id) + '" title="Редагувати оголошення" aria-label="Редагувати оголошення">Змін.</button>' +
                '<button type="button" class="board-icon-btn is-delete" data-delete-board="' + escapeHtml(p.id) + '" title="Видалити оголошення" aria-label="Видалити оголошення">×</button>' +
              "</div>" +
            "</div>" +
            "<h3>" + escapeHtml(p.title) + "</h3>" +
            "<p>" + escapeHtml(p.text) + "</p>" +
            priceHtml +
            '<div class="board-card-foot">' +
              '<div class="board-author">' +
                "<strong>" + escapeHtml(p.author || "Анонімний Вася") + "</strong>" +
                (p.contact ? "<small>" + escapeHtml(p.contact) + "</small>" : "") +
              "</div>" +
              actionHtml +
            "</div>" +
          "</article>"
        );
      })
      .join("");
    observeRevealItems(grid);
  }

  function renderTckRules() {
    var grid = qs("#tck-rules-grid");
    if (!grid || !data.tckImmunityRules) return;
    grid.innerHTML = data.tckImmunityRules
      .map(function (r) {
        var cls = "status-" + r.statusType;
        return (
          '<article class="tck-raid-card">' +
            '<div class="tck-raid-top">' +
              '<span class="tag-badge">' + escapeHtml(r.badge) + "</span>" +
              '<span class="train-status ' + escapeHtml(cls) + '">' + escapeHtml(r.status) + "</span>" +
            "</div>" +
            "<h4>" + escapeHtml(r.title) + "</h4>" +
            "<p>" + escapeHtml(r.desc) + "</p>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderTckPosters() {
    var grid = qs("#tck-posters-grid");
    if (!grid || !data.tckPosters) return;
    grid.innerHTML = data.tckPosters
      .map(function (p) {
        return (
          '<article class="tck-poster-card">' +
            '<div class="tck-poster-media">' +
              '<img src="' + escapeHtml(p.image) + '" alt="' + escapeHtml(p.title) + '" loading="lazy" data-open-img="' + escapeHtml(p.image) + '" data-img-title="' + escapeHtml(p.title) + '">' +
            "</div>" +
            '<div class="tck-poster-body">' +
              '<span class="tag-badge tag-warn">' + escapeHtml(p.tag) + "</span>" +
              "<h4>" + escapeHtml(p.title) + "</h4>" +
              "<p>" + escapeHtml(p.desc) + "</p>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderChurchSchedule() {
    var list = qs("#church-schedule-list");
    if (!list || !data.churchSchedule) return;
    list.innerHTML = data.churchSchedule
      .map(function (item) {
        return (
          '<div class="schedule-item">' +
            "<span>" + escapeHtml(item.day) + "</span>" +
            "<strong>" + escapeHtml(item.title) + "</strong>" +
            "<small>" + escapeHtml(item.host) + "</small>" +
          "</div>"
        );
      })
      .join("");
  }

  function renderHotel() {
    var grid = qs("#hotel-rooms-grid");
    var select = qs("#hotel-room");
    if (!data.hotelRooms) return;

    if (grid) {
      grid.innerHTML = data.hotelRooms
        .map(function (rm) {
          var imgHtml = rm.image
            ? '<img class="hotel-room-img" src="' + escapeHtml(rm.image) + '" alt="' + escapeHtml(rm.name) + '" loading="lazy" data-open-img="' + escapeHtml(rm.image) + '" data-img-title="' + escapeHtml(rm.name + " — " + rm.price) + '">'
            : "";
          return (
            '<article class="hotel-room-card">' +
              imgHtml +
              '<span class="tag-badge">' + escapeHtml(rm.badge) + "</span>" +
              "<h4>" + escapeHtml(rm.name) + "</h4>" +
              '<div class="hotel-room-price">' + escapeHtml(rm.price) + "</div>" +
              "<p>" + escapeHtml(rm.perks) + "</p>" +
            "</article>"
          );
        })
        .join("");
    }

    if (select) {
      select.innerHTML = data.hotelRooms
        .map(function (rm) {
          return '<option value="' + escapeHtml(rm.name + " (" + rm.price + ")") + '">' + escapeHtml(rm.name + " — " + rm.price) + "</option>";
        })
        .join("");
    }
  }

  function renderCasinoZones() {
    var grid = qs("#casino-zones-grid");
    if (!grid || !data.casinoZones) return;
    grid.innerHTML = data.casinoZones
      .map(function (z) {
        return (
          '<article class="station-line-card casino-zone-card">' +
            '<img src="' + escapeHtml(z.image) + '" alt="' + escapeHtml(z.name) + '" loading="lazy" data-open-img="' + escapeHtml(z.image) + '" data-img-title="' + escapeHtml(z.name) + '">' +
            '<div class="station-line-body">' +
              "<h4>" + escapeHtml(z.name) + "</h4>" +
              "<p>" + escapeHtml(z.desc) + "</p>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function getVisibleMapMarkers() {
    if (!data.cityMap || !data.cityMap.markers) return [];
    return data.cityMap.markers.filter(function (m) {
      return state.mapFilter === "all" || m.category === state.mapFilter;
    });
  }

  function renderCityMapDetail(marker) {
    var detailBox = qs("#city-map-detail");
    if (!detailBox) return;

    if (!marker) {
      detailBox.innerHTML = '<div class="city-map-empty">Оберіть мітку на мапі, щоб переглянути координати та опис.</div>';
      return;
    }

    var imgHtml = marker.image
      ? '<div class="map-detail-media">' +
          '<img src="' + escapeHtml(marker.image) + '" alt="' + escapeHtml(marker.name) + '" data-open-img="' + escapeHtml(marker.image) + '" data-img-title="' + escapeHtml(marker.name) + '">' +
        "</div>"
      : "";

    var ctaParts = [];
    if (marker.page) {
      ctaParts.push('<a href="#' + escapeHtml(marker.page) + '" class="btn btn-primary btn-block">Перейти на сторінку →</a>');
    } else if (marker.locId) {
      ctaParts.push('<button type="button" class="btn btn-primary btn-block" data-open-loc="' + escapeHtml(marker.locId) + '">Детальніше про локацію →</button>');
    }
    if (marker.secondaryPage) {
      ctaParts.push('<a href="#' + escapeHtml(marker.secondaryPage) + '" class="btn btn-goodman btn-block">' + escapeHtml(marker.secondaryLabel || "Додатково →") + "</a>");
    }
    var ctaHtml = ctaParts.join("");

    detailBox.innerHTML =
      imgHtml +
      '<div class="map-detail-body">' +
        '<div class="map-detail-top">' +
          '<span class="tag-badge">' + escapeHtml(marker.categoryLabel) + "</span>" +
          '<span class="map-detail-coords">X: ' + marker.x + " · Y: " + marker.y + " · Z: " + marker.z + "</span>" +
        "</div>" +
        "<h3>" + escapeHtml(marker.name) + "</h3>" +
        "<p>" + escapeHtml(marker.desc) + "</p>" +
        (ctaHtml ? '<div class="map-detail-actions">' + ctaHtml + "</div>" : "") +
      "</div>";

    detailBox.classList.remove("is-updating");
    void detailBox.offsetWidth;
    detailBox.classList.add("is-updating");
  }

  function selectMapMarker(markerId) {
    var visible = getVisibleMapMarkers();
    if (!visible.length) return;
    var chosen = visible.filter(function (m) { return m.id === markerId; })[0] || visible[0];
    state.selectedMapId = chosen.id;

    qsa(".map-pin", qs("#city-map-pins")).forEach(function (el) {
      el.classList.toggle("is-active", el.getAttribute("data-map-id") === chosen.id);
    });

    qsa(".map-list-item", qs("#city-map-list")).forEach(function (el) {
      el.classList.toggle("is-active", el.getAttribute("data-map-select") === chosen.id);
    });

    renderCityMapDetail(chosen);
  }

  function renderCityMap() {
    var pinsBox = qs("#city-map-pins");
    var listBox = qs("#city-map-list");
    if (!pinsBox || !data.cityMap) return;

    var bounds = data.cityMap.bounds;
    var spanX = bounds.maxX - bounds.minX;
    var spanZ = bounds.maxZ - bounds.minZ;
    var visible = getVisibleMapMarkers();

    var selected = visible.filter(function (m) { return m.id === state.selectedMapId; })[0] || visible[0] || null;
    if (selected) {
      state.selectedMapId = selected.id;
    }

    pinsBox.classList.toggle("hide-labels", !state.showMapLabels);
    pinsBox.innerHTML = visible
      .map(function (m) {
        var leftPct = (((m.x - bounds.minX) / spanX) * 100).toFixed(3);
        var topPct = (((m.z - bounds.minZ) / spanZ) * 100).toFixed(3);
        var isActive = selected && m.id === selected.id;
        var cls =
          "map-pin pin-cat-" + escapeHtml(m.category) +
          " label-" + escapeHtml(m.labelPos || "top") +
          (isActive ? " is-active" : "");

        return (
          '<button type="button" class="' + cls + '" data-map-id="' + escapeHtml(m.id) + '" style="left: ' + leftPct + "%; top: " + topPct + '%;" aria-label="' + escapeHtml(m.name) + ' (X: ' + m.x + ', Y: ' + m.y + ', Z: ' + m.z + ')">' +
            '<span class="map-pin-dot" aria-hidden="true"></span>' +
            '<span class="map-pin-label">' + escapeHtml(m.name) + "</span>" +
          "</button>"
        );
      })
      .join("");

    if (listBox) {
      listBox.innerHTML = visible
        .map(function (m) {
          var isActive = selected && m.id === selected.id;
          return (
            '<button type="button" class="map-list-item' + (isActive ? " is-active" : "") + '" data-map-select="' + escapeHtml(m.id) + '">' +
              '<span class="map-list-dot pin-cat-' + escapeHtml(m.category) + '" aria-hidden="true"></span>' +
              '<span class="map-list-text">' +
                "<strong>" + escapeHtml(m.name) + "</strong>" +
                "<small>Y: " + m.y + " · " + escapeHtml(m.categoryLabel) + "</small>" +
              "</span>" +
              '<span class="map-list-coords">' + m.x + ", " + m.z + "</span>" +
            "</button>"
          );
        })
        .join("");
    }

    renderCityMapDetail(selected);
  }

  function renderStationLines() {
    var grid = qs("#station-lines-grid");
    if (!grid || !data.stationLines) return;
    grid.innerHTML = data.stationLines
      .map(function (ln) {
        return (
          '<article class="station-line-card">' +
            '<img src="' + escapeHtml(ln.image) + '" alt="' + escapeHtml(ln.name) + '" loading="lazy" data-open-img="' + escapeHtml(ln.image) + '" data-img-title="' + escapeHtml(ln.name) + '">' +
            '<div class="station-line-body">' +
              "<h4>" + escapeHtml(ln.name) + "</h4>" +
              "<p>" + escapeHtml(ln.desc) + "</p>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function getFilteredLocations() {
    return data.locations.filter(function (loc) {
      return state.locationFilter === "all" || loc.category === state.locationFilter;
    });
  }

  function renderLocations() {
    var grid = qs("#locations-grid");
    if (!grid) return;

    var list = getFilteredLocations();
    grid.innerHTML = list
      .map(function (loc) {
        return (
          '<article class="location-card" data-open-loc="' + escapeHtml(loc.id) + '">' +
            '<div class="location-media">' +
              '<img src="' + escapeHtml(loc.image) + '" alt="' + escapeHtml(loc.name) + '" loading="lazy">' +
              '<span class="location-tag">' + escapeHtml(loc.tag) + "</span>" +
            "</div>" +
            '<div class="location-body">' +
              '<div class="location-coords">' + escapeHtml(loc.coords) + "</div>" +
              "<h3>" + escapeHtml(loc.name) + "</h3>" +
              "<p>" + escapeHtml(loc.shortDesc) + "</p>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
    observeRevealItems(grid);
  }

  function renderCinemaPosters() {
    var grid = qs("#cinema-posters-grid");
    if (!grid || !data.cinemaPosters) return;
    grid.innerHTML = data.cinemaPosters
      .map(function (p) {
        var imgStyle = p.imgPos ? ' style="object-position: ' + escapeHtml(p.imgPos) + ';"' : "";
        return (
          '<button type="button" class="poster-card" data-open-poster="' + escapeHtml(p.id) + '" aria-label="Афіша: ' + escapeHtml(p.title) + '">' +
            '<img src="' + escapeHtml(p.image) + '" alt="' + escapeHtml(p.title) + '" loading="lazy"' + imgStyle + ">" +
            '<div class="poster-scrim"></div>' +
            '<span class="poster-badge">' + escapeHtml(p.badge) + "</span>" +
            '<span class="poster-time">🕒 ' + escapeHtml(p.time) + "</span>" +
            '<div class="poster-caption">' +
              '<span class="poster-format">' + escapeHtml(p.format) + "</span>" +
              "<h4>" + escapeHtml(p.title) + "</h4>" +
            "</div>" +
          "</button>"
        );
      })
      .join("");
  }

  function renderVideos() {
    var grid = qs("#videos-grid");
    if (!grid) return;
    grid.innerHTML = data.videos
      .map(function (vid) {
        var thumb = "https://i.ytimg.com/vi/" + encodeURIComponent(vid.id) + "/hqdefault.jpg";
        var ytUrl = "https://www.youtube.com/watch?v=" + encodeURIComponent(vid.id);
        return (
          '<article class="video-card">' +
            '<button type="button" class="video-thumb-btn" data-play-video="' + escapeHtml(vid.id) + '" aria-label="Дивитися: ' + escapeHtml(vid.title) + '">' +
              '<img src="' + thumb + '" alt="' + escapeHtml(vid.title) + '" loading="lazy">' +
              '<span class="play-circle" aria-hidden="true">▶</span>' +
              '<span class="video-duration">' + escapeHtml(vid.duration) + "</span>" +
            "</button>" +
            '<div class="video-card-body">' +
              '<span class="eyebrow eyebrow-gold">' + escapeHtml(vid.tag) + "</span>" +
              "<h3>" + escapeHtml(vid.title) + "</h3>" +
              "<p>" + escapeHtml(vid.desc) + "</p>" +
              '<div class="video-card-actions">' +
                '<button type="button" class="btn btn-primary" data-play-video="' + escapeHtml(vid.id) + '">▶ Дивитися в залі</button>' +
                '<a href="' + ytUrl + '" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">YouTube ↗</a>' +
              "</div>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderTimeline() {
    var track = qs("#timeline-track");
    if (!track) return;
    track.innerHTML = data.timeline
      .map(function (era) {
        return (
          '<article class="timeline-card">' +
            '<img src="' + escapeHtml(era.image) + '" alt="' + escapeHtml(era.title) + '" loading="lazy" data-open-img="' + escapeHtml(era.image) + '" data-img-title="' + escapeHtml(era.era + " — " + era.title) + '">' +
            '<div class="timeline-card-body">' +
              '<div class="timeline-era">' + escapeHtml(era.era) + "</div>" +
              "<h4>" + escapeHtml(era.title) + "</h4>" +
              "<p>" + escapeHtml(era.desc) + "</p>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ===========================
     CNAP QUEUE LOGIC
  =========================== */
  function findServiceLabel(serviceId) {
    var found = data.cnapServices.filter(function (s) {
      return s.id === serviceId;
    })[0];
    return found ? found.label : "Загальне звернення";
  }

  function isVipVasyaName(rawName) {
    var norm = String(rawName || "").trim().toLowerCase().replace(/\s+/g, " ");
    return (
      norm === "вася" ||
      norm === "vasya" ||
      norm === "бомж вася" ||
      norm === "лєгенда бомж вася" ||
      norm === "легенда бомж вася" ||
      norm === "вася гудман" ||
      norm === "гудман" ||
      norm === "адвокат вася гудман" ||
      norm === "vasya goodman"
    );
  }

  var CNAP_SERVICE_NOTES = {
    "diamonds": "Заяву зареєстровано у справі «ВСе Алмазі украв человек павук». Очікуйте відповіді від адвоката Васі Гудмана.",
    "vasya-cert": "Офіційну довідку форми №001-В «Я — Вася» підтверджено. Можете показувати патрулю ТЦК СП!",
    "syrnik-complaint": "Скаргу підшито до тому №13. Орієнтовний термін розгляду — щойно Діма Сирнік накриє хоча б один дах.",
    "tck-appeal": "Заявку на оскарження бусифікації передано у вікно №2. Оливковий бус тимчасово переведено в режим очікування.",
    "build-permit": "Дозвіл на будівництво схвалено! Прохання дотримуватися стандартів 5опки (а не 13% Сирніка) і не будувати незаконні пристройки біля ЦНАПу.",
    "foreign-passport": "Вас записано на оформлення закордонного паспорта для виїзду за межі MonteGobbo (до Козятина, Жмеринки або крізь Портал в Україну).",
    "event-permit": "Дозвіл на проведення заходів видано! Площа Володі та сцена готові — не забудьте запросити Васю Найду."
  };

  function buildApprovedHtml(displayName, serviceId, specialNote) {
    var ticketNum = "№В-" + Math.floor(1000 + Math.random() * 8999);
    var windowNum = Math.floor(1 + Math.random() * 4);
    var serviceLabel = findServiceLabel(serviceId);
    var serviceNote = CNAP_SERVICE_NOTES[serviceId]
      ? '<div class="cnap-service-note">ℹ️ ' + escapeHtml(CNAP_SERVICE_NOTES[serviceId]) + "</div>"
      : "";

    return (
      '<div class="cnap-outcome is-approved">' +
        '<div class="rubber-stamp stamp-ok">СХВАЛЕНО · ВАСЯ ПІДТВЕРДЖЕНИЙ</div>' +
        "<h3>Вітаємо у черзі, " + escapeHtml(displayName) + "!</h3>" +
        "<p>" + escapeHtml(specialNote || "Особу верифіковано за Міським Законом №1 «Про загальне Васювання». Ваш електронний талон сформовано.") + "</p>" +
        '<div class="ticket-meta">' +
          "<div><span>Номер талона</span><strong>" + ticketNum + "</strong></div>" +
          "<div><span>Вікно прийому</span><strong>Вікно №" + windowNum + " (Вася)</strong></div>" +
          "<div><span>Послуга</span><strong>" + escapeHtml(serviceLabel) + "</strong></div>" +
          "<div><span>Орієнтовне очікування</span><strong>Поки Діма Сирнік достроїть</strong></div>" +
        "</div>" +
        serviceNote +
        '<div class="outcome-actions" style="margin-top: 12px;">' +
          '<button type="button" class="btn btn-ghost-dark" id="reset-cnap-btn">Подати ще одну заявку</button>' +
        "</div>" +
      "</div>"
    );
  }

  function buildErrorHtml(stamp, title, message, showBecomeVasya) {
    var fixBtn = showBecomeVasya
      ? '<button type="button" class="btn btn-primary" id="become-vasya-btn">Автоматично стати «Вася»</button>'
      : "";

    return (
      '<div class="cnap-outcome is-error">' +
        '<div class="rubber-stamp stamp-err">' + escapeHtml(stamp) + "</div>" +
        "<h3>" + escapeHtml(title) + "</h3>" +
        "<p>" + escapeHtml(message) + "</p>" +
        '<div class="outcome-actions">' +
          fixBtn +
          '<button type="button" class="btn btn-goodman" data-open-goodman>Оскаржити через Васю Гудмана</button>' +
        "</div>" +
      "</div>"
    );
  }

  function evaluateCnap(rawName, serviceId) {
    var trimmed = rawName.trim();
    var norm = trimmed.toLowerCase().replace(/\s+/g, " ");

    if (!norm) {
      return buildErrorHtml(
        "ПОМИЛКА 400 · ПОРОЖНЬО",
        "Хто ви, невідомий мандрівнику?",
        "Поле імені порожнє! Навіть щоб отримати відмову або помідор, треба представитися.",
        true
      );
    }

    if (norm === "вася" || norm === "vasya") {
      return buildApprovedHtml(trimmed, serviceId);
    }

    if (norm === "бомж вася" || norm === "лєгенда бомж вася" || norm === "легенда бомж вася") {
      return buildApprovedHtml(
        "Лєгенда Бомж Вася",
        serviceId,
        "Абсолютний VIP-статус першопрохідця! Охорона ЦНАПу розступилася, а касир ECONOM CLAS передав вітання."
      );
    }

    if (norm === "вася гудман" || norm === "гудман" || norm === "vasya goodman") {
      return buildApprovedHtml(
        "Адвокат Вася Гудман",
        serviceId,
        "Юридичний пріоритет! Талон видано миттєво, але система просить не переконувати комп'ютер у невинуватості Чєлавека Павука."
      );
    }

    if (norm === "вася саламанка") {
      return buildApprovedHtml(
        "Вася Саламанка",
        serviceId,
        "Формально ви — Вася, тож талон видано, але охорона ЦНАПу тихо викликала адвоката і поглядає на дошку оголошень."
      );
    }

    if (norm === "василина" || norm === "васелина") {
      return buildErrorHtml(
        "ПОМИЛКА 403 · ЗБІЙ ВІКНА №2",
        "Увага! Зафіксовано спробу вводу «Василина»!",
        "База даних ЦНАПу розпізнає лише чоловічу базову комплектацію «Вася». Через ваше звернення вікно №2 уже зависло на три ігрові дні, а вас внесли у спеціальний архів!",
        true
      );
    }

    if (
      norm === "чєлавек паук" ||
      norm === "человек паук" ||
      norm === "людина павук" ||
      norm === "павук" ||
      norm === "spider-man" ||
      norm === "spiderman"
    ) {
      return buildErrorHtml(
        "ТРИВОГА 403 · ВИКРАДАЧ АЛМАЗІВ",
        "Двері ЦНАПу заблоковано! Це Чєлавек Паук!",
        "Система безпеки впізнала фігуранта справи «ВСе Алмазі украв человек павук». Негайно поверніть алмази у скриню — або дзвоніть своєму адвокату!",
        true
      );
    }

    if (norm === "діма сирнік" || norm === "дима сырник" || norm === "діма" || norm === "сирнік") {
      return buildErrorHtml(
        "ПОМИЛКА 403 · ПРОГРЕС 13%",
        "Заявка не може бути завершена!",
        "Як і всі ваші споруди, форма зупинилася на 13% заповнення. Система вимагає спочатку накрити бодай один дах — або змінити ім'я на Вася.",
        true
      );
    }

    if (norm === "груба жінка" || norm === "грубая женщина") {
      return buildErrorHtml(
        "ПОМИЛКА 403 · НЕ ВАСЯ (АЛЕ СТРАШНО)",
        "Система боїться вам відмовляти…",
        "Шановна Груба Жінко, ви у списку недоторканних винятків MonteGobbo, але жорсткий код ЦНАПу фізично приймає тільки Вась. Будь ласка, не сваріться на термінал!",
        true
      );
    }

    if (norm === "вова" || norm === "володя" || norm === "vova") {
      return buildErrorHtml(
        "ПОМИЛКА 403? ПРОСИМО ВИБАЧЕННЯ, ВОВО!",
        "Термінал ЦНАПу тремтить і просить вибачення…",
        "Пане Вово, ви — абсолютний авторитет MonteGobbo, якому підкоряються всі! На жаль, старий скрипт черги досі жорстко перевіряє лише слово «Вася». Будь ласка, не карайте сервер — натисніть кнопку нижче або викличте Васю Гудмана!",
        true
      );
    }

    if (norm === "sovahays" || norm === "совахейс" || norm === "сова") {
      return buildErrorHtml(
        "⚡ ВИЯВЛЕНО ЗАСНОВНИКА · sovaHays",
        "Німб розпізнано! Але черга вперто хоче «Вася»",
        "Шановний засновнику sovaHays, настоятелю Церкви Матінки Божої та володарю Create! Система схиляє процесор, та закон №1 не зробив винятку навіть для творців сервера.",
        true
      );
    }

    if (norm === "baydezer" || norm === "байдезер") {
      return buildErrorHtml(
        "🎬 ВИЯВЛЕНО ЗАСНОВНИКА · Baydezer",
        "Режисера впізнано! Та камера №2 знову видала 403",
        "Шановний співзасновнику Baydezer і генію Baydezer Studios! Термінал готовий зняти документалку про вашу велич, але талон дає виключно на ім'я «Вася».",
        true
      );
    }

    var exceptionsMap = {
      "містер": "Фігурант «Містер»! Засекречений статус підтверджено, однак база даних ЦНАПу не приймає заявок без імені «Вася».",
      "містер п": "Засекречений статус Містера П зафіксовано! На жаль, база даних ЦНАПу не знає такого псевдоніма і пускає виключно Вась.",
      "містер а": "ДОСТУП ВІДХИЛЕНО: профіль Містера А знаходиться під архівним грифом. Змініть ім'я на «Вася» або зверніться до юриста.",
      "містер б": "Досьє Містера Б розпізнано, проте в електронну чергу дозволено записуватись лише громадянам із іменем «Вася».",
      "маріо": "It's-a me — але не Вася! Маріо, ви почесний майстер мідних труб Create, та термінал ЦНАПу пускає виключно Вась.",
      "mario": "Mario, ваш сантехнічний імунітет поважають у мерії, однак електронна черга вимагає ім'я «Вася».",
      "луїджі": "Луїджі, ми знаємо, що ви чесний сантехнік і просто виконуєте свою роботу з благоустрою, але термінал пускає лише Вась!",
      "luigi": "Luigi, поважаємо вашу роботу по трубах Create, та електронна черга вперто чекає на ім'я «Вася».",
      "5опка": "5опка, ваш Кримський міст — шедевр на 100%, але навіть видатним будівельникам у ЦНАПі потрібна довідка «Я — Вася»!",
      "5opka": "5opka, кричущий успіх із Кримським мостом зафіксовано, та система ЦНАПу вперто чекає на ім'я «Вася»."
    };

    if (exceptionsMap[norm]) {
      return buildErrorHtml(
        "ПОМИЛКА 403 · VIP-ВИНЯТОК",
        "Ім'я у списку винятків, але НЕ Вася!",
        exceptionsMap[norm],
        true
      );
    }

    if (norm === "василь" || norm === "василий" || norm === "васьок") {
      return buildErrorHtml(
        "ПОМИЛКА 403 · ЗАНАДТО ОФІЦІЙНО",
        "Майже влучили, але це не «Вася»!",
        "У місті MonteGobbo визнається виключно канонічна форма «Вася» (без «Василь» і без офіціозу).",
        true
      );
    }

    return buildErrorHtml(
      "ПОМИЛКА 403 · НЕ-ВАСЯ",
      "Громадянина «" + trimmed + "» не знайдено!",
      "Електронна черга ЦНАПу MonteGobbo обслуговує виключно Вась. Ім'я «" + trimmed + "» заблоковано міським законом №1. Ви можете негайно стати Васею або найняти адвоката.",
      true
    );
  }

  function handleCnapSubmit(event) {
    event.preventDefault();
    var nameInput = qs("#cnap-name");
    var serviceSelect = qs("#cnap-service");
    var resultBox = qs("#cnap-result");
    if (!nameInput || !serviceSelect || !resultBox) return;

    resultBox.innerHTML = evaluateCnap(nameInput.value, serviceSelect.value);
    var isApproved = Boolean(qs(".cnap-outcome.is-approved", resultBox));
    showToast(
      isApproved ? "Електронний талон ЦНАП сформовано" : "Помилка 403 — перевірте ім'я у терміналі ЦНАП",
      isApproved ? "ok" : "danger"
    );
  }

  /* ===========================
     DIMA SYRNIK TRACKER
  =========================== */
  function updateSyrnikUi() {
    var pct = state.syrnikPercent + "%";
    var fill = qs("#syrnik-progress-fill");
    var disp = qs("#syrnik-pct-display");
    var heroStat = qs("#hero-syrnik-pct");
    var bar = qs("#syrnik-progressbar");
    var excuseEl = qs("#syrnik-excuse");

    if (fill) fill.style.width = pct;
    if (disp) disp.textContent = pct;
    if (heroStat) heroStat.textContent = pct;
    if (bar) bar.setAttribute("aria-valuenow", String(state.syrnikPercent));
    if (excuseEl) {
      var exc = data.syrnikExcuses[state.syrnikExcuseIdx % data.syrnikExcuses.length];
      excuseEl.textContent = "Актуальна відмазка: «" + exc + "»";
    }
  }

  function handleHelpSyrnik() {
    if (state.syrnikPercent > 1) {
      state.syrnikPercent -= 1;
    } else {
      state.syrnikPercent = 13;
    }
    state.syrnikExcuseIdx = (state.syrnikExcuseIdx + 1) % data.syrnikExcuses.length;
    updateSyrnikUi();
    showToast("Прогрес Діми Сирніка: " + state.syrnikPercent + "%", "warn");
  }

  /* ===========================
     POPUP ADS (GOODMAN / SYRNIK)
  =========================== */
  function scheduleNextPopup(delayMs) {
    if (state.popupMuted) return;
    if (state.popupTimerId) {
      clearTimeout(state.popupTimerId);
    }
    state.popupTimerId = setTimeout(showNextPopupAd, delayMs);
  }

  function hidePopupAd(reschedule) {
    var box = qs("#popup-ad");
    if (box) box.hidden = true;
    if (reschedule && !state.popupMuted) {
      scheduleNextPopup(240000);
    }
  }

  function isAnyModalOpen() {
    return qsa(".modal").some(function (m) {
      return !m.hidden;
    });
  }

  function showNextPopupAd() {
    if (state.popupMuted) return;
    if (!data.popupAds || !data.popupAds.length) return;
    if (isAnyModalOpen()) {
      scheduleNextPopup(10000);
      return;
    }

    var ad = data.popupAds[state.popupIndex % data.popupAds.length];
    state.popupIndex += 1;

    var box = qs("#popup-ad");
    if (!box) return;

    box.className = "popup-ad " + (ad.who === "goodman" ? "is-goodman" : "is-syrnik");
    qs("#popup-ad-badge").textContent = ad.badge;
    qs("#popup-ad-img").src = ad.image;
    qs("#popup-ad-img").alt = ad.title;
    qs("#popup-ad-title").textContent = ad.title;
    qs("#popup-ad-text").textContent = ad.text;

    var ctaBtn = qs("#popup-ad-cta");
    ctaBtn.textContent = ad.cta;
    ctaBtn.className = "btn btn-block " + (ad.who === "goodman" ? "btn-goodman" : "btn-primary");
    ctaBtn.setAttribute("data-popup-action", ad.action);

    box.hidden = false;
  }

  /* ===========================
     MODALS & LIGHTBOX
  =========================== */
  function resetTransientForms() {
    var formIds = ["cnap-form", "tck-form", "candle-form", "hotel-form", "ticket-form", "tomato-form"];
    formIds.forEach(function (id) {
      var form = qs("#" + id);
      if (form && typeof form.reset === "function") form.reset();
    });
    var cnapRes = qs("#cnap-result");
    if (cnapRes && state.initialCnapResultHtml) {
      cnapRes.className = "cnap-result";
      cnapRes.innerHTML = state.initialCnapResultHtml;
    }
    ["tck-result", "candle-result", "hotel-result", "ticket-result", "tomato-result", "goodman-call-status"].forEach(function (id) {
      var el = qs("#" + id);
      if (el) el.hidden = true;
    });
  }

  function openModal(id) {
    var modal = qs("#" + id);
    if (!modal) return;
    if (id === "tomato-modal") {
      var tForm = qs("#tomato-form");
      if (tForm && typeof tForm.reset === "function") tForm.reset();
      var tRes = qs("#tomato-result");
      if (tRes) tRes.hidden = true;
    } else if (id === "goodman-modal") {
      var gStatus = qs("#goodman-call-status");
      if (gStatus) gStatus.hidden = true;
    }
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeAllModals() {
    qsa(".modal").forEach(function (m) {
      m.hidden = true;
    });
    var tForm = qs("#tomato-form");
    if (tForm && typeof tForm.reset === "function") tForm.reset();
    var tRes = qs("#tomato-result");
    if (tRes) tRes.hidden = true;
    var gStatus = qs("#goodman-call-status");
    if (gStatus) gStatus.hidden = true;
    var playerBox = qs("#video-player-box");
    if (playerBox) playerBox.innerHTML = "";
    document.body.style.overflow = "";
  }

  function openArticleModal(articleId) {
    var item =
      data.featuredNews && data.featuredNews.id === articleId
        ? data.featuredNews
        : data.news.filter(function (n) {
            return n.id === articleId;
          })[0];
    if (!item) return;

    var artImg = qs("#article-img");
    artImg.src = item.image;
    artImg.alt = item.title;
    artImg.classList.toggle("is-poster", Boolean(item.isPosterImage));
    qs("#article-meta").textContent = item.category + " • " + item.date + " • " + item.author;
    qs("#article-title").textContent = item.title;
    var sponsoredNotice = item.sponsoredBy
      ? '<div class="news-sponsored-banner is-modal">💰 ' + escapeHtml(item.sponsoredBy) + "</div>"
      : "";
    qs("#article-paragraphs").innerHTML =
      sponsoredNotice +
      item.fullText
        .map(function (p) {
          return "<p>" + escapeHtml(p) + "</p>";
        })
        .join("");
    openModal("article-modal");
  }

  function renderLightboxItem() {
    var item = state.lightboxItems[state.lightboxIndex];
    if (!item) return;
    qs("#lightbox-img").src = item.image;
    qs("#lightbox-img").alt = item.title;
    qs("#lightbox-meta").textContent = item.meta || "";
    qs("#lightbox-title").textContent = item.title || "";
    qs("#lightbox-desc").textContent = item.desc || "";

    var multi = state.lightboxItems.length > 1;
    qs("#lb-prev").style.display = multi ? "block" : "none";
    qs("#lb-next").style.display = multi ? "block" : "none";
  }

  function openLocationLightbox(locId) {
    var locs = getFilteredLocations();
    var idx = 0;
    state.lightboxItems = locs.map(function (l, i) {
      if (l.id === locId) idx = i;
      return {
        image: l.image,
        meta: "📍 " + l.coords + " • " + l.tag,
        title: l.name,
        desc: l.fullDesc
      };
    });
    state.lightboxIndex = idx;
    renderLightboxItem();
    openModal("lightbox-modal");
  }

  function openSingleImageLightbox(src, title) {
    state.lightboxItems = [
      {
        image: src,
        meta: "АРХІВ СКРІНШОТІВ MONTEGOBBO",
        title: title || "Фото з сервера MonteGobbo",
        desc: "Офіційний кадр із міської колекції скріншотів."
      }
    ];
    state.lightboxIndex = 0;
    renderLightboxItem();
    openModal("lightbox-modal");
  }

  function openPosterLightbox(posterId) {
    var posters = data.cinemaPosters || [];
    if (!posters.length) return;
    var idx = 0;
    state.lightboxItems = posters.map(function (p, i) {
      if (p.id === posterId) idx = i;
      return {
        image: p.image,
        meta: "🎬 " + (p.format || "АФІША") + " • Сеанс о " + (p.time || "19:00"),
        title: p.title,
        desc: p.desc || "Кінопоказ у червоному залі Кінотеатру MonteGobbo."
      };
    });
    state.lightboxIndex = idx;
    renderLightboxItem();
    openModal("lightbox-modal");
  }

  function openVideoModal(videoId) {
    var vid = data.videos.filter(function (v) {
      return v.id === videoId;
    })[0];
    if (!vid) return;

    var ytUrl = "https://www.youtube.com/watch?v=" + encodeURIComponent(vid.id);
    var thumb = "https://i.ytimg.com/vi/" + encodeURIComponent(vid.id) + "/hqdefault.jpg";
    var playerBox = qs("#video-player-box");

    if (window.location.protocol === "file:") {
      playerBox.innerHTML =
        '<div class="video-file-fallback">' +
          '<img src="' + thumb + '" alt="' + escapeHtml(vid.title) + '">' +
          '<div class="video-file-fallback-inner">' +
            "<h4>Локальний режим (file://)</h4>" +
            "<p>Браузери блокують вбудований YouTube-плеєр при відкритті файлу напряму з диска. Натисніть кнопку нижче, щоб дивитися відео на YouTube, або запустіть сайт онлайн (Netlify / GitHub Pages).</p>" +
          "</div>" +
        "</div>";
    } else {
      playerBox.innerHTML =
        '<iframe src="https://www.youtube-nocookie.com/embed/' +
        encodeURIComponent(vid.id) +
        '?rel=0" title="' +
        escapeHtml(vid.title) +
        '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
    }

    qs("#video-modal-tag").textContent = vid.tag + " • " + vid.duration;
    qs("#video-modal-title").textContent = vid.title;
    qs("#video-modal-desc").textContent = vid.desc;
    qs("#video-yt-link").href = ytUrl;
    openModal("video-modal");
  }

  /* ===========================
     EVENTS
  =========================== */
  function bindEvents() {
    window.addEventListener("hashchange", function () {
      var nextPage = resolvePageFromHash();
      if (nextPage !== state.currentPage) {
        navigateTo(nextPage, { fromHashChange: true });
      }
    });

    var navBackBtn = qs("#nav-back-btn");
    if (navBackBtn) {
      navBackBtn.addEventListener("click", function () {
        if (state.pageHistory.length > 0) {
          var prev = state.pageHistory.pop();
          navigateTo(prev, { isBack: true });
        } else if (state.currentPage !== "home") {
          navigateTo("home", { isBack: true });
        }
      });
    }

    var mapFilters = qs("#map-filters");
    if (mapFilters) {
      mapFilters.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-map-filter]");
        if (!btn) return;
        state.mapFilter = btn.getAttribute("data-map-filter");
        qsa("[data-map-filter]", mapFilters).forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderCityMap();
      });
    }

    var mapLabelsToggle = qs("#map-labels-toggle");
    if (mapLabelsToggle) {
      mapLabelsToggle.addEventListener("change", function () {
        state.showMapLabels = Boolean(mapLabelsToggle.checked);
        var pinsBox = qs("#city-map-pins");
        if (pinsBox) {
          pinsBox.classList.toggle("hide-labels", !state.showMapLabels);
        }
      });
    }

    var mapPinsBox = qs("#city-map-pins");
    if (mapPinsBox) {
      mapPinsBox.addEventListener("click", function (e) {
        var pin = e.target.closest("[data-map-id]");
        if (!pin) return;
        selectMapMarker(pin.getAttribute("data-map-id"));
      });
    }

    var mapListBox = qs("#city-map-list");
    if (mapListBox) {
      mapListBox.addEventListener("click", function (e) {
        var item = e.target.closest("[data-map-select]");
        if (!item) return;
        selectMapMarker(item.getAttribute("data-map-select"));
      });
    }

    var cnapForm = qs("#cnap-form");
    if (cnapForm) {
      cnapForm.addEventListener("submit", handleCnapSubmit);
    }

    function evaluateTck(rawName) {
      var val = rawName.trim();
      var norm = val.toLowerCase().replace(/\s+/g, " ");
      var displayName = val || "Невідомий";

      if (norm === "вася" || norm === "vasya") {
        return {
          ok: true,
          title: "✅ БРОНЬ ПІДТВЕРДЖЕНО («" + displayName + "»)",
          category: "Категорія А · Закон №1 (Форма №001-В)",
          text: "Довічна бронь громадянина MonteGobbo. Оливковий експрес ТЦК СП вітає вас і бажає щасливої дороги коліями Create."
        };
      }
      if (norm === "бомж вася" || norm === "лєгенда бомж вася" || norm === "легенда бомж вася") {
        return {
          ok: true,
          title: "⭐ БРОНЬ ПІДТВЕРДЖЕНО («" + displayName + "»)",
          category: "Категорія S · Легенда лавочки №0001",
          text: "Абсолютний авторитет вулиць! Патруль ТЦК СП з повагою віддає честь і ніколи не зачіпає вашу лавочку."
        };
      }
      if (norm === "вася гудман" || norm === "гудман" || norm === "адвокат вася гудман" || norm === "vasya goodman") {
        return {
          ok: true,
          title: "⚖️ БРОНЬ ПІДТВЕРДЖЕНО («" + displayName + "»)",
          category: "Категорія Б · Юридичний щит (Ліцензія №001-MG)",
          text: "Офіційний адвокатський імунітет. Навіть спроба перевірити ваші документи автоматично переносить справу до суду."
        };
      }
      if (norm === "вася саламанка") {
        return {
          ok: true,
          title: "✅ БРОНЬ ПІДТВЕРДЖЕНО («" + displayName + "»)",
          category: "Категорія Б-Особлива · «Тихенький Вася»",
          text: "Формально ви — Вася, тож бронь чинна, але патруль про всяк випадок тримається на ввічливій дистанції."
        };
      }
      if (norm === "вова" || norm === "володя" || norm === "vova") {
        return {
          ok: true,
          title: "⚡ ПАТРУЛЬ ВИСТРУНЧИВСЯ («" + displayName + "»)",
          category: "Категорія Ω · Абсолютна влада MonteGobbo",
          text: "Його бояться й беззаперечно слухаються всі! Бригада ТЦК СП негайно поступається дорогою та розчищає злітну смугу для синьо-жовтого біплана."
        };
      }
      if (norm === "sovahays" || norm === "совахейс" || norm === "сова") {
        return {
          ok: true,
          title: "👑 ЗАСНОВНИКА ПІДТВЕРДЖЕНО («sovaHays»)",
          category: "Категорія Ω · Засновник і Настоятель",
          text: "Духовний та інженерний імунітет Create. У вашій присутності котли оливкового буса автоматично вимикаються з поваги."
        };
      }
      if (norm === "baydezer" || norm === "байдезер") {
        return {
          ok: true,
          title: "🎬 ЗАСНОВНИКА ПІДТВЕРДЖЕНО («Baydezer»)",
          category: "Категорія Ω · Співзасновник і Режисер",
          text: "Режисерський імунітет Baydezer Studios. Кожен патрульний, який потрапить у ваш кадр, автоматично йде у масовку."
        };
      }
      if (norm === "груба жінка" || norm === "грубая женщина") {
        return {
          ok: true,
          title: "⚠️ ПАТРУЛЬ ЗДАЄ НАЗАД («" + displayName + "»)",
          category: "Категорія Г · Абсолютний страх",
          text: "Побачивши Грубу Жінку, бригада ТЦК СП чемно віддала честь, зачинила двері буса і тихо поїхала у Крижані Шпилі."
        };
      }
      if (norm === "маріо" || norm === "mario") {
        return {
          ok: true,
          title: "🍄 БРОНЬ ПІДТВЕРДЖЕНО («Маріо»)",
          category: "Категорія М · Критична інфраструктура (Сантехніка Create)",
          text: "Незамінний майстер мідних труб і водогону. Без вас тиск у заводських котлах упаде — проїзд вільний!"
        };
      }
      if (norm === "луїджі" || norm === "luigi") {
        return {
          ok: true,
          title: "🍄 БРОНЬ ПІДТВЕРДЖЕНО («Луїджі»)",
          category: "Категорія М · Критична інфраструктура (Сантехніка та благоустрій)",
          text: "Чесний молодший брат-сантехнік Create, який просто виконує свою роботу для міста. Повна службова бронь!"
        };
      }
      if (norm === "містер п" || norm === "містер а" || norm === "містер б" || norm === "містер") {
        return {
          ok: true,
          title: "🕶️ БРОНЬ ПІДТВЕРДЖЕНО («" + displayName + "»)",
          category: "Категорія Х · Засекречена бронь [ЦІЛКОМ ТАЄМНО]",
          text: "Архівний гриф мерії MonteGobbo. Працівникам ТЦК СП навіть не дозволено відкривати вашу папку — вільний прохід."
        };
      }
      if (norm === "5опка" || norm === "5opka") {
        return {
          ok: true,
          title: "🌉 БРОНЬ ПІДТВЕРДЖЕНО («5опка»)",
          category: "Категорія К · Почесний архітектор (100% Кримський міст)",
          text: "Унікальна інженерна бронь за першу у місті споруду, реально доведену до 100% готовності."
        };
      }
      if (norm === "вася найда" || norm === "ілля найда") {
        return {
          ok: true,
          title: "🎤 БРОНЬ ПІДТВЕРДЖЕНО («" + displayName + "»)",
          category: "Категорія Ш · Гастрольна бронь (Сцена Площі Володі)",
          text: "Культурна бронь хедлайнера «Фестивалю твого літа». Сцена й публіка чекають!"
        };
      }
      if (norm === "діма сирнік" || norm === "дима сырник" || norm === "діма" || norm === "сирнік") {
        return {
          ok: false,
          title: "🏗️ БРОНЬ ЗАВИСЛА НА 13% («" + displayName + "»)",
          category: "Категорія В · Будівельна амністія (завершено на 13%)",
          text: "Подали документи на бронювання, але 87% довідки досі чекають на підвіз андезиту. Радимо докрити бодай один дах або йти до Васі Гудмана!"
        };
      }
      if (norm === "чєлавек паук" || norm === "человек паук" || norm === "людина павук" || norm === "павук" || norm === "spiderman" || norm === "spider-man") {
        return {
          ok: false,
          title: "🚨 БРОНЬ АНУЛЬОВАНО («" + displayName + "»)",
          category: "Категорія 0 · Бронь анульовано («Алмазна справа»)",
          text: "Замість броні на ваше ім'я відкрито ордер на повернення алмазів зі скрині біля годинника!"
        };
      }
      if (norm === "василина" || norm === "васелина") {
        return {
          ok: false,
          title: "⚠️ ЗБІЙ БАЗИ ТЦК СП («" + displayName + "»)",
          category: "Категорія 403 · Збій бази даних",
          text: "Система не знає форми «Василина» — сервер завис на три ігрові дні, поки бригада звіряється з вікном №2 ЦНАПу."
        };
      }
      return {
        ok: false,
        title: "🚨 БРОНЬ ВІДСУТНЯ («" + displayName + "»)",
        category: "Категорія — · Бронь відсутня",
        text: "Негайно оформіть довідку «Я — Вася» у <a href='#cnap' class='inline-link'>ЦНАПі</a> або зверніться до адвоката Васі Гудмана, інакше найближчий вагон уже розігріває котел!"
      };
    }

    var tckForm = qs("#tck-form");
    if (tckForm) {
      tckForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = qs("#tck-name");
        var res = qs("#tck-result");
        if (!input || !res) return;
        var out = evaluateTck(input.value);
        res.hidden = false;
        res.className = "subpage-result " + (out.ok ? "is-ok" : "is-danger");
        res.innerHTML =
          "<strong>" + escapeHtml(out.title) + "</strong>" +
          '<div class="tck-category-pill">' + escapeHtml(out.category) + "</div>" +
          "<p style='margin:6px 0 0;'>" + out.text + "</p>";
      });
    }

    var CANDLE_RESPONSES = {
      syrnik: "Прохання за будівництво Діми Сирніка прийнято. Отець sovaHays благословив андезит — імовірність пробити стелю 13% зросла на 0.001%.",
      stolen: "Молитву за повернення алмазів та вкрадених речей записано до церковної книги. Прохання тримати двері зачиненими від Чєлавека Паука.",
      health: "Свічку за міцне здоров'я мешканців MonteGobbo запалено! Нехай оминають усі несподівані вибухи, падіння на дорозі та протяги в Крижаних Шпилях.",
      repose: "Тиху поминальну свічку запалено у Церкві Матінки Божої. Світла пам'ять і спокій.",
      casino: "Благословення на чесну гру в Казино MonteGobbo активовано! Качка у Duck Derby уже розминає крила, а кулька на рулетці — на низькому старті.",
      ukraine: "Свічку за Україну, її захисників і мирне небо запалено! Синьо-жовті прапори над MonteGobbo майорять ще яскравіше."
    };

    var candleForm = qs("#candle-form");
    if (candleForm) {
      candleForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var selectEl = qs("#candle-intent");
        var intentKey = selectEl.value;
        var intentLabel = selectEl.options[selectEl.selectedIndex]
          ? selectEl.options[selectEl.selectedIndex].textContent.trim()
          : intentKey;
        var res = qs("#candle-result");
        state.candleCount += 1;
        qs("#candle-count").textContent = String(state.candleCount);
        res.hidden = false;
        res.className = "subpage-result is-ok";
        res.innerHTML =
          "<strong>🕯️ Свічку «" +
          escapeHtml(intentLabel) +
          "» запалено!</strong><p style='margin:6px 0 0;'>" +
          escapeHtml(CANDLE_RESPONSES[intentKey] || "Намір передано отцю sovaHays у Церкві Матінки Божої.") +
          "</p>";
        showToast("Свічку запалено. Всього благословень: " + state.candleCount, "ok");
      });
    }

    var hotelForm = qs("#hotel-form");
    if (hotelForm) {
      hotelForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var guest = qs("#hotel-guest").value.trim() || "Вася";
        var normGuest = guest.toLowerCase().replace(/\s+/g, " ");
        var room = qs("#hotel-room").value;
        var nights = qs("#hotel-nights").value || "1";
        var res = qs("#hotel-result");
        res.hidden = false;
        res.className = "subpage-result is-ok";
        if (normGuest === "sovahays" || normGuest === "совахейс" || normGuest === "сова") {
          res.innerHTML =
            "<strong>👑 ПАСХАЛКА ЗАСНОВНИКА · №HTL-SOVA-01</strong><p style='margin:6px 0 0;'>Безкоштовний пентхаус для <strong>sovaHays</strong> на " +
            escapeHtml(nights) +
            " ночей! Вид прямо на Церкву Матінки Божої, полірування золотого німба й свіжі голубці о 07:00.</p>";
        } else if (normGuest === "baydezer" || normGuest === "байдезер") {
          res.innerHTML =
            "<strong>🎬 ПАСХАЛКА ЗАСНОВНИКА · №HTL-BAYD-01</strong><p style='margin:6px 0 0;'>Режисерський люкс Baydezer Studios для <strong>Baydezer</strong> на " +
            escapeHtml(nights) +
            " ночей! Приватний кіноекран, попкорн 24/7 і подвійна порція голубців безкоштовно.</p>";
        } else if (normGuest === "вова" || normGuest === "володя" || normGuest === "vova") {
          res.innerHTML =
            "<strong>⚡ СПЕЦБРОНЬ АВТОРИТЕТУ · №HTL-VOVA-01</strong><p style='margin:6px 0 0;'>Весь поверх звільнено миттєво для <strong>" +
            escapeHtml(guest) +
            "</strong>! Персонал стоїть струнко, ангар для біплана відкрито, оплата — 0 смарагдів.</p>";
        } else {
          res.innerHTML =
            "<strong>🛎️ Бронь №HTL-" +
            Math.floor(100 + Math.random() * 899) +
            " підтверджено!</strong><p style='margin:6px 0 0;'>Гість: <strong>" +
            escapeHtml(guest) +
            "</strong> · Номер: " +
            escapeHtml(room) +
            " · Ночей: " +
            escapeHtml(nights) +
            ". Голубці на сніданок чекатимуть о 07:00.</p>";
        }
        showToast("Номер у Готелі «HOTEL» заброньовано для " + guest, "ok");
      });
    }

    var ticketForm = qs("#ticket-form");
    if (ticketForm) {
      ticketForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var pax = qs("#ticket-passenger").value.trim() || "Вася";
        var normPax = pax.toLowerCase().replace(/\s+/g, " ");
        var route = qs("#ticket-route").value;
        var wclass = qs("#ticket-class").value;
        var res = qs("#ticket-result");
        var specialPass = null;

        if (normPax === "sovahays" || normPax === "совахейс" || normPax === "сова") {
          specialPass = {
            mod: "is-founder-sova",
            crown: "FOUNDER PASS · ГОЛОВНИЙ ІНЖЕНЕР CREATE",
            code: "MG-SOVA-01",
            subtitle: "ІМЕННИЙ ПЕРЕПУСТ ЗАСНОВНИКА",
            name: "SOVAHAYS",
            immunity: "КАТЕГОРІЯ Ω · ДУХОВНИЙ ТА ІНЖЕНЕРНИЙ ІМУНІТЕТ",
            perks: [
              "Особистий мідний паровоз",
              "Благословення Церкви Матінки Божої",
              "Безлімітний андезит"
            ]
          };
        } else if (normPax === "baydezer" || normPax === "байдезер") {
          specialPass = {
            mod: "is-founder-baydezer",
            crown: "DIRECTOR PASS · BAYDEZER STUDIOS",
            code: "MG-BAYD-01",
            subtitle: "РЕЖИСЕРСЬКИЙ ПРОЇЗНИЙ КВИТОК",
            name: "BAYDEZER",
            immunity: "КАТЕГОРІЯ Ω · ПОВНИЙ ІМУНІТЕТ СПІВЗАСНОВНИКА",
            perks: [
              "Вагон-кінозал із червоними кріслами",
              "Безлімітний попкорн",
              "Місце №1 у першому вагоні"
            ]
          };
        } else if (normPax === "вова" || normPax === "володя" || normPax === "vova") {
          specialPass = {
            mod: "is-boss-vova",
            crown: "SUPREME PASS · АВТОРИТЕТ MONTEGOBBO",
            code: "MG-VOVA-01",
            subtitle: "ПЕРЕПУСТ ВИЩОГО РІВНЯ ВПЛИВУ",
            name: pax.toUpperCase(),
            immunity: "КАТЕГОРІЯ Ω · УСІ БЕЗЗАПЕРЕЧНО ПІДКОРЯЮТЬСЯ",
            perks: [
              "Усі потяги поступаються колією",
              "Персональний ангар для біплана",
              "Почесний ескорт провідників"
            ]
          };
        } else if (isVipVasyaName(pax)) {
          specialPass = {
            mod: "",
            crown: "GOLDEN PASS · MONTEGOBBO VIP",
            code: "V-0001-GOLD",
            subtitle: "ІМЕННИЙ КВИТОК ПЕРШОГО КЛАСУ",
            name: pax.toUpperCase(),
            immunity: "ПОВНИЙ ІМУНІТЕТ ТЦК · ПРІОРИТЕТ №1",
            perks: [
              "Безкоштовний чай у золотому підстаканнику",
              "Червоний килим на пероні",
              "2 гарячі голубці у дорогу"
            ]
          };
        }

        res.hidden = false;
        if (specialPass) {
          res.className = "ticket-result-wrap";
          res.innerHTML =
            '<div class="vip-vasya-ticket' + (specialPass.mod ? " " + specialPass.mod : "") + '">' +
              '<div class="vip-ticket-head">' +
                '<span class="vip-crown-pill">' + escapeHtml(specialPass.crown) + "</span>" +
                '<span class="vip-ticket-serial">№' + escapeHtml(specialPass.code) + "</span>" +
              "</div>" +
              '<div class="vip-ticket-pax">' +
                "<small>" + escapeHtml(specialPass.subtitle) + "</small>" +
                "<h4>" + escapeHtml(specialPass.name) + "</h4>" +
                '<span class="vip-immunity-pill">' + escapeHtml(specialPass.immunity) + "</span>" +
              "</div>" +
              '<div class="vip-ticket-grid">' +
                "<div><span>Маршрут Create</span><strong>" + escapeHtml(route) + "</strong></div>" +
                "<div><span>Вагон</span><strong>" + escapeHtml(wclass) + "</strong></div>" +
              "</div>" +
              '<div class="vip-perks-strip">' +
                specialPass.perks.map(function (pk) { return "<span>" + escapeHtml(pk) + "</span>"; }).join("") +
              "</div>" +
              '<div class="vip-barcode-row" aria-hidden="true">' +
                "<span>UZ-CREATE // MONTEGOBBO // " + escapeHtml(specialPass.code) + "</span>" +
                '<span class="vip-bars">▌▌▍▌▐▌▍▌▌▐▌</span>' +
              "</div>" +
            "</div>";
        } else {
          var ticketCode = "CR-" + Math.floor(1000 + Math.random() * 8999);
          res.className = "subpage-result is-ok standard-ticket";
          res.innerHTML =
            "<strong>КВИТОК №" +
            ticketCode +
            "</strong><p style='margin:6px 0 0;'>Пасажир: <strong>" +
            escapeHtml(pax) +
            "</strong><br>Маршрут: " +
            escapeHtml(route) +
            "<br>Вагон: " +
            escapeHtml(wclass) +
            "</p>";
        }
        showToast(
          specialPass
            ? "Видрукувано перепустку для " + specialPass.name
            : "Залізничний квиток Create видрукувано",
          "ok"
        );
      });
    }

    var boardFilters = qs("#board-filters");
    if (boardFilters) {
      boardFilters.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-board-filter]");
        if (!btn) return;
        state.boardFilter = btn.getAttribute("data-board-filter");
        qsa("[data-board-filter]", boardFilters).forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderBoard();
      });
    }

    var toggleBoardBtn = qs("#toggle-board-form-btn");
    if (toggleBoardBtn) {
      toggleBoardBtn.addEventListener("click", function () {
        var wrap = qs("#board-form-wrap");
        if (!wrap) return;
        if (wrap.hidden) {
          resetBoardFormMode();
          wrap.hidden = false;
          toggleBoardBtn.textContent = "Сховати форму";
        } else {
          wrap.hidden = true;
          resetBoardFormMode();
          toggleBoardBtn.textContent = "Подати оголошення";
        }
      });
    }

    var cancelBoardBtn = qs("#cancel-board-edit-btn");
    if (cancelBoardBtn) {
      cancelBoardBtn.addEventListener("click", function () {
        var wrap = qs("#board-form-wrap");
        if (wrap) wrap.hidden = true;
        resetBoardFormMode();
        if (toggleBoardBtn) toggleBoardBtn.textContent = "Подати оголошення";
      });
    }

    var boardGrid = qs("#board-grid");
    if (boardGrid) {
      boardGrid.addEventListener("click", function (e) {
        var editBtn = e.target.closest("[data-edit-board]");
        if (editBtn) {
          var editId = editBtn.getAttribute("data-edit-board");
          var post = getAllBoardPosts().filter(function (p) { return p.id === editId; })[0];
          if (!post) return;

          state.editingBoardId = post.id;
          qs("#board-title").value = post.title || "";
          qs("#board-category").value = post.category || "services";
          qs("#board-author").value = post.author || "";
          qs("#board-contact").value = post.contact || post.price || "";
          qs("#board-text").value = post.text || "";

          var heading = qs("#board-form-heading");
          var submitBtn = qs("#board-submit-btn");
          var cancelBtn = qs("#cancel-board-edit-btn");
          var wrap = qs("#board-form-wrap");
          if (heading) heading.textContent = "Редагувати оголошення";
          if (submitBtn) submitBtn.textContent = "Зберегти зміни";
          if (cancelBtn) cancelBtn.hidden = false;
          if (wrap) {
            wrap.hidden = false;
            wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
          if (toggleBoardBtn) toggleBoardBtn.textContent = "Сховати форму";
          return;
        }

        var delBtn = e.target.closest("[data-delete-board]");
        if (delBtn) {
          var delId = delBtn.getAttribute("data-delete-board");
          var wasCustom = false;
          state.boardState.custom = state.boardState.custom.filter(function (p) {
            if (p.id === delId) {
              wasCustom = true;
              return false;
            }
            return true;
          });
          if (!wasCustom && state.boardState.deletedIds.indexOf(delId) === -1) {
            state.boardState.deletedIds.push(delId);
          }
          if (state.boardState.edited[delId]) {
            delete state.boardState.edited[delId];
          }
          if (state.editingBoardId === delId) {
            var wrapEl = qs("#board-form-wrap");
            if (wrapEl) wrapEl.hidden = true;
            resetBoardFormMode();
            if (toggleBoardBtn) toggleBoardBtn.textContent = "Подати оголошення";
          }
          saveBoardState();
          renderBoard();
          showToast("Оголошення видалено з дошки", "warn");
        }
      });
    }

    var boardForm = qs("#board-form");
    if (boardForm) {
      boardForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var titleEl = qs("#board-title");
        var catEl = qs("#board-category");
        var authorEl = qs("#board-author");
        var contactEl = qs("#board-contact");
        var textEl = qs("#board-text");
        var title = titleEl.value.trim();
        var text = textEl.value.trim();
        if (!title || !text) return;

        var cat = catEl.value || "services";
        var rawAuthor = authorEl.value.trim() || "Вася";
        var normAuthor = rawAuthor.toLowerCase().replace(/\s+/g, " ");
        var finalAuthor = rawAuthor;
        var pinColor = BOARD_PIN_BY_CATEGORY[cat] || "blue";

        if (normAuthor === "sovahays" || normAuthor === "совахейс" || normAuthor === "сова") {
          finalAuthor = "👑 sovaHays (Засновник)";
          pinColor = "gold";
        } else if (normAuthor === "baydezer" || normAuthor === "байдезер") {
          finalAuthor = "🎬 Baydezer (Засновник)";
          pinColor = "gold";
        } else if (normAuthor === "вова" || normAuthor === "володя" || normAuthor === "vova") {
          finalAuthor = "⚡ " + rawAuthor + " (Авторитет)";
          pinColor = "gold";
        }

        var updatedFields = {
          category: cat,
          categoryLabel: BOARD_CATEGORY_LABELS[cat] || "Оголошення",
          pinColor: pinColor,
          title: title,
          text: text,
          author: finalAuthor,
          contact: contactEl.value.trim() || "Дошка MonteGobbo"
        };

        if (state.editingBoardId) {
          var editId = state.editingBoardId;
          var updatedCustom = false;
          state.boardState.custom = state.boardState.custom.map(function (p) {
            if (p.id === editId) {
              updatedCustom = true;
              return {
                id: p.id,
                category: updatedFields.category,
                categoryLabel: updatedFields.categoryLabel,
                pinColor: updatedFields.pinColor,
                title: updatedFields.title,
                text: updatedFields.text,
                author: updatedFields.author,
                contact: updatedFields.contact,
                date: "Відредаговано"
              };
            }
            return p;
          });
          if (!updatedCustom) {
            state.boardState.edited[editId] = {
              category: updatedFields.category,
              categoryLabel: updatedFields.categoryLabel,
              pinColor: updatedFields.pinColor,
              title: updatedFields.title,
              text: updatedFields.text,
              author: updatedFields.author,
              contact: updatedFields.contact,
              price: "",
              date: "Відредаговано"
            };
          }
        } else {
          var newPost = {
            id: "custom-" + Date.now(),
            category: updatedFields.category,
            categoryLabel: updatedFields.categoryLabel,
            pinColor: updatedFields.pinColor,
            title: updatedFields.title,
            text: updatedFields.text,
            author: updatedFields.author,
            contact: updatedFields.contact,
            date: "Щойно"
          };
          state.boardState.custom.unshift(newPost);
          state.boardFilter = "all";
          qsa("[data-board-filter]", boardFilters).forEach(function (b) {
            b.classList.toggle("active", b.getAttribute("data-board-filter") === "all");
          });
        }

        var wasEditingBoard = Boolean(state.editingBoardId);
        saveBoardState();
        var wrap = qs("#board-form-wrap");
        if (wrap) wrap.hidden = true;
        resetBoardFormMode();
        if (toggleBoardBtn) toggleBoardBtn.textContent = "Подати оголошення";
        renderBoard();
        showToast(
          wasEditingBoard ? "Зміни в оголошенні збережено" : "Оголошення прикріплено на дошку",
          "ok"
        );
      });
    }

    var helpSyrnikBtn = qs("#help-syrnik-btn");
    if (helpSyrnikBtn) {
      helpSyrnikBtn.addEventListener("click", handleHelpSyrnik);
    }

    var resFilters = qs("#resident-filters");
    if (resFilters) {
      resFilters.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-res-filter]");
        if (!btn) return;
        state.residentFilter = btn.getAttribute("data-res-filter");
        qsa("[data-res-filter]", resFilters).forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderResidents();
      });
    }

    var resSearch = qs("#resident-search");
    if (resSearch) {
      resSearch.addEventListener("input", function () {
        state.residentSearch = resSearch.value;
        renderResidents();
      });
    }

    var locFilters = qs("#location-filters");
    if (locFilters) {
      locFilters.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-loc-filter]");
        if (!btn) return;
        state.locationFilter = btn.getAttribute("data-loc-filter");
        qsa("[data-loc-filter]", locFilters).forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderLocations();
      });
    }

    var callGoodmanBtn = qs("#call-goodman-btn");
    if (callGoodmanBtn) {
      callGoodmanBtn.addEventListener("click", function () {
        var status = qs("#goodman-call-status");
        if (!status) return;
        status.hidden = false;
        status.textContent =
          "📞 Дзвінок прийнято! Вася Гудман уже виїжджає до вас із пачкою бланків ЦНАП та алібі на всі випадки життя.";
        showToast("Вася Гудман прийняв виклик", "ok");
      });
    }

    var tomatoForm = qs("#tomato-form");
    if (tomatoForm) {
      tomatoForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = qs("#tomato-input");
        var res = qs("#tomato-result");
        if (!input || !res) return;
        var contribution = input.value.trim() || "неоціненну допомогу місту";
        var low = contribution.toLowerCase();
        res.hidden = false;
        if (low.indexOf("вова") !== -1 || low.indexOf("володя") !== -1 || low.indexOf("vova") !== -1) {
          res.innerHTML =
            '<div class="tomato-emoji">🍅🍅🍅</div>' +
            "<h3>КОМІСІЯ НЕГАЙНО ПОСТУПИЛАСЯ</h3>" +
            "<p>Згадано ім'я <strong>Вови</strong>! Комісія миттєво перелякалася й замість одного помідора тремтячими руками передає <strong>цілий ящик добірних помідорів</strong> та салютує!</p>";
        } else if (low.indexOf("sovahays") !== -1 || low.indexOf("совахейс") !== -1 || low.indexOf("baydezer") !== -1 || low.indexOf("байдезер") !== -1) {
          res.innerHTML =
            '<div class="tomato-emoji">🍅✨</div>' +
            "<h3>ЗОЛОТИЙ ПОМІДОР ЗАСНОВНИКА</h3>" +
            "<p>У заявці помічено ім'я засновника MonteGobbo! На знак глибокої поваги комісія вручає <strong>1 (один) ексклюзивний ЗОЛОТИЙ помідор</strong>… але все одно лише один!</p>";
        } else {
          res.innerHTML =
            '<div class="tomato-emoji">🍅</div>' +
            "<h3>ВЕРДИКТ КОМІСІЇ MONTEGOBBO</h3>" +
            "<p>Ми уважно розглянули ваш вклад («" +
            escapeHtml(contribution) +
            "»). Не важливо, наскільки грандіозна це робота — комісія урочисто вручає вам <strong>1 (один) свіжий помідор</strong>!</p>";
        }
      });
    }

    var popupClose = qs("#popup-ad-close");
    if (popupClose) {
      popupClose.addEventListener("click", function () {
        hidePopupAd(true);
      });
    }

    var popupMute = qs("#popup-ad-mute");
    if (popupMute) {
      popupMute.addEventListener("click", function () {
        state.popupMuted = true;
        if (state.popupTimerId) {
          clearTimeout(state.popupTimerId);
          state.popupTimerId = null;
        }
        hidePopupAd(false);
        try {
          sessionStorage.setItem("montegobbo_popup_muted", "1");
        } catch (e) {
          // ignore storage errors
        }
      });
    }

    var popupCta = qs("#popup-ad-cta");
    if (popupCta) {
      popupCta.addEventListener("click", function () {
        var action = popupCta.getAttribute("data-popup-action");
        hidePopupAd(true);
        if (action === "goodman") {
          var callStatus = qs("#goodman-call-status");
          if (callStatus) callStatus.hidden = true;
          openModal("goodman-modal");
        } else if (action === "syrnik") {
          navigateTo("news", { scrollToId: "syrnik-tracker" });
        }
      });
    }

    qs("#lb-prev").addEventListener("click", function () {
      if (!state.lightboxItems.length) return;
      state.lightboxIndex = (state.lightboxIndex - 1 + state.lightboxItems.length) % state.lightboxItems.length;
      renderLightboxItem();
    });

    qs("#lb-next").addEventListener("click", function () {
      if (!state.lightboxItems.length) return;
      state.lightboxIndex = (state.lightboxIndex + 1) % state.lightboxItems.length;
      renderLightboxItem();
    });

    document.addEventListener("click", function (e) {
      var target = e.target;

      var eggJump = target.closest("[data-egg-jump]");
      if (eggJump) {
        e.preventDefault();
        e.stopPropagation();
        closeAllModals();
        navigateTo(eggJump.getAttribute("data-egg-jump"));
        return;
      }

      if (target.closest("[data-open-tomato-from-eggs]")) {
        e.preventDefault();
        e.stopPropagation();
        closeAllModals();
        openModal("tomato-modal");
        return;
      }

      var hashLink = target.closest('a[href^="#"]');
      if (hashLink) {
        var page = hashLink.getAttribute("href").slice(1);
        if (VALID_PAGES.indexOf(page) !== -1) {
          e.preventDefault();
          navigateTo(page);
          return;
        }
      }

      if (target.closest("[data-close-modal]")) {
        closeAllModals();
        return;
      }

      if (target.closest("[data-open-goodman]")) {
        var callStatus = qs("#goodman-call-status");
        if (callStatus) callStatus.hidden = true;
        openModal("goodman-modal");
        return;
      }

      if (target.closest("[data-open-tomato]")) {
        var tRes = qs("#tomato-result");
        if (tRes) tRes.hidden = true;
        openModal("tomato-modal");
        return;
      }

      if (target.closest("[data-open-eggs]")) {
        openModal("easter-eggs-modal");
        return;
      }

      var fillBtn = target.closest("[data-fill-name]");
      if (fillBtn) {
        var nameInput = qs("#cnap-name");
        if (nameInput) {
          nameInput.value = fillBtn.getAttribute("data-fill-name");
          nameInput.focus();
        }
        return;
      }

      var tckFillBtn = target.closest("[data-tck-fill]");
      if (tckFillBtn) {
        var tckInput = qs("#tck-name");
        if (tckInput) {
          tckInput.value = tckFillBtn.getAttribute("data-tck-fill");
          tckInput.focus();
        }
        return;
      }

      if (target.id === "become-vasya-btn") {
        var inp = qs("#cnap-name");
        if (inp) {
          inp.value = "Вася";
          qs("#cnap-result").innerHTML = evaluateCnap("Вася", qs("#cnap-service").value);
        }
        return;
      }

      if (target.id === "reset-cnap-btn") {
        qs("#cnap-name").value = "";
        qs("#cnap-name").focus();
        return;
      }

      var articleBtn = target.closest("[data-open-article]");
      if (articleBtn) {
        openArticleModal(articleBtn.getAttribute("data-open-article"));
        return;
      }

      var locTrigger = target.closest("[data-open-loc]");
      if (locTrigger) {
        openLocationLightbox(locTrigger.getAttribute("data-open-loc"));
        return;
      }

      var imgTrigger = target.closest("[data-open-img]");
      if (imgTrigger) {
        openSingleImageLightbox(
          imgTrigger.getAttribute("data-open-img"),
          imgTrigger.getAttribute("data-img-title") || imgTrigger.getAttribute("alt")
        );
        return;
      }

      var posterTrigger = target.closest("[data-open-poster]");
      if (posterTrigger) {
        openPosterLightbox(posterTrigger.getAttribute("data-open-poster"));
        return;
      }

      var vidTrigger = target.closest("[data-play-video]");
      if (vidTrigger) {
        openVideoModal(vidTrigger.getAttribute("data-play-video"));
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeAllModals();
        return;
      }
      var lb = qs("#lightbox-modal");
      if (lb && !lb.hidden) {
        if (e.key === "ArrowLeft") qs("#lb-prev").click();
        if (e.key === "ArrowRight") qs("#lb-next").click();
      }
    });

    var headerEl = qs(".site-header");
    var scrollTopBtn = qs("#scroll-top-btn");
    function handleWindowScroll() {
      var y = window.scrollY || window.pageYOffset || 0;
      if (headerEl) headerEl.classList.toggle("is-scrolled", y > 12);
      if (scrollTopBtn) {
        var showTop = y > 400;
        scrollTopBtn.classList.toggle("is-visible", showTop);
        scrollTopBtn.setAttribute("aria-hidden", String(!showTop));
      }
    }
    window.addEventListener("scroll", handleWindowScroll, { passive: true });
    handleWindowScroll();

    if (scrollTopBtn) {
      scrollTopBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
      });
    }
  }

  /* ===========================
     INIT
  =========================== */
  function init() {
    var cnapResEl = qs("#cnap-result");
    if (cnapResEl) state.initialCnapResultHtml = cnapResEl.innerHTML;
    loadBoardState();
    setupScrollReveal();
    renderTicker();
    renderCnapServices();
    renderNews();
    renderTrainBoard();
    renderSyrnikBuilds();
    renderResidents();
    renderBoard();
    renderTckRules();
    renderTckPosters();
    renderChurchSchedule();
    renderHotel();
    renderCasinoZones();
    renderStationLines();
    renderCityMap();
    renderLocations();
    renderCinemaPosters();
    renderVideos();
    renderTimeline();
    bindEvents();

    navigateTo(resolvePageFromHash(), { preserveScroll: true, isInit: true });

    if (qs("#new-year-modal")) {
      setTimeout(function () {
        var anyOpen = qsa(".modal").some(function (m) {
          return !m.hidden;
        });
        if (!anyOpen) {
          openModal("new-year-modal");
        }
      }, 220);
    }

    try {
      if (sessionStorage.getItem("montegobbo_popup_muted") === "1") {
        state.popupMuted = true;
      }
    } catch (e) {
      // ignore storage errors
    }

    if (!state.popupMuted) {
      // First floating ad pops up after 75 seconds so it isn't intrusive
      scheduleNextPopup(75000);
    }
  }

  init();
})();
