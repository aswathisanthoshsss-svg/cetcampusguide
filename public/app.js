/* ============================================================
   CET Campus Guide — app.js
   Drives auth, navigation, all section rendering, the Leaflet
   campus map, global search, and the admin CRUD tools.
   Talks to the backend exclusively through window.CETApi.
   ============================================================ */

(function () {
  const CAMPUS_CENTER = [8.5441425, 76.9043013];
  const CATEGORY_COLORS = {
    Academic: "#083E75",
    Admin: "#D6B25E",
    Hostel: "#2E7353",
    Library: "#6d5dfc",
    Transport: "#B9573F",
    Food: "#c2413d",
    Sports: "#d97706",
    Other: "#657286"
  };

  const state = {
    user: null,
    cet: null,
    guide: null,
    locations: [],
    map: null,
    markers: new Map(),
    routeLine: null
  };

  const els = {};

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    cacheElements();
    bindAuthForm();
    bindNav();
    bindGlobalSearch();
    bindAdminForms();

    try {
      const session = await window.CETApi.session();
      await enterApp(session.user);
    } catch {
      showAuthView();
    }
  }

  function cacheElements() {
    els.authView = document.getElementById("authView");
    els.appView = document.getElementById("appView");
    els.authForm = document.getElementById("authForm");
    els.authTitle = document.getElementById("authTitle");
    els.authSubtitle = document.getElementById("authSubtitle");
    els.authStatus = document.getElementById("authStatus");
    els.authSubmit = document.getElementById("authSubmit");
    els.nameField = document.getElementById("nameField");
    els.nameInput = document.getElementById("nameInput");
    els.emailInput = document.getElementById("emailInput");
    els.passwordInput = document.getElementById("passwordInput");
    els.roleField = document.getElementById("roleField");
    els.roleInput = document.getElementById("roleInput");
    els.adminCodeField = document.getElementById("adminCodeField");
    els.adminCodeInput = document.getElementById("adminCodeInput");
    els.demoBtn = document.getElementById("demoBtn");
    els.segmentBtns = document.querySelectorAll("[data-auth-mode]");

    els.userName = document.getElementById("userName");
    els.userMeta = document.getElementById("userMeta");
    els.logoutBtn = document.getElementById("logoutBtn");
    els.nav = document.getElementById("nav");
    els.pageTitle = document.getElementById("pageTitle");
    els.globalSearch = document.getElementById("globalSearch");
    els.searchResults = document.getElementById("searchResults");

    els.welcomeLine = document.getElementById("welcomeLine");
    els.checklist = document.getElementById("checklist");
    els.featureGrid = document.getElementById("featureGrid");

    els.semesterSelect = document.getElementById("semesterSelect");
    els.driveLink = document.getElementById("driveLink");
    els.semesterCards = document.getElementById("semesterCards");

    els.locationSearch = document.getElementById("locationSearch");
    els.categoryFilter = document.getElementById("categoryFilter");
    els.locationList = document.getElementById("locationList");
    els.routeFrom = document.getElementById("routeFrom");
    els.routeTo = document.getElementById("routeTo");
    els.routeBtn = document.getElementById("routeBtn");
    els.fitBtn = document.getElementById("fitBtn");
    els.routeSummary = document.getElementById("routeSummary");

    els.clubsText = document.getElementById("clubsText");
    els.whatsappLink = document.getElementById("whatsappLink");
    els.eventsList = document.getElementById("eventsList");
    els.adviceList = document.getElementById("adviceList");

    els.libraryTiming = document.getElementById("libraryTiming");
    els.libraryNotes = document.getElementById("libraryNotes");
    els.hostelText = document.getElementById("hostelText");
    els.transportText = document.getElementById("transportText");
    els.contactsText = document.getElementById("contactsText");

    els.adminLocked = document.getElementById("adminLocked");
    els.adminTools = document.getElementById("adminTools");
    els.adminStatus = document.getElementById("adminStatus");
    els.editLibraryTiming = document.getElementById("editLibraryTiming");
    els.editLibraryNotes = document.getElementById("editLibraryNotes");
    els.editFaculty = document.getElementById("editFaculty");
    els.editClubs = document.getElementById("editClubs");
    els.saveGuideBtn = document.getElementById("saveGuideBtn");

    els.editLocationName = document.getElementById("editLocationName");
    els.editLocationCategory = document.getElementById("editLocationCategory");
    els.editLocationLat = document.getElementById("editLocationLat");
    els.editLocationLng = document.getElementById("editLocationLng");
    els.editLocationNote = document.getElementById("editLocationNote");
    els.saveLocationBtn = document.getElementById("saveLocationBtn");
    els.newLocationBtn = document.getElementById("newLocationBtn");
  }

  /* ---------------------------------------------------------
     Auth view
  --------------------------------------------------------- */
  function bindAuthForm() {
    let mode = "login";

    els.segmentBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.authMode;
        els.segmentBtns.forEach((b) => b.classList.toggle("active", b === btn));
        const isSignup = mode === "signup";
        els.nameField.classList.toggle("hidden", !isSignup);
        els.roleField.classList.toggle("hidden", !isSignup);
        els.adminCodeField.classList.toggle("hidden", !isSignup || els.roleInput.value !== "admin");
        els.authTitle.textContent = isSignup ? "Create your account" : "Log in to continue";
        els.authSubtitle.textContent = isSignup
          ? "Set up a CET guide account to save your checklist and profile."
          : "Use your CET guide account to open the home page.";
        els.authSubmit.textContent = isSignup ? "Sign up" : "Log in";
        setStatus(els.authStatus, "");
      });
    });

    els.roleInput.addEventListener("change", () => {
      els.adminCodeField.classList.toggle("hidden", els.roleInput.value !== "admin");
    });

    els.authForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      setStatus(els.authStatus, "");
      const email = els.emailInput.value.trim();
      const password = els.passwordInput.value;

      try {
        let result;
        if (mode === "signup") {
          result = await window.CETApi.signup({
            name: els.nameInput.value.trim() || "Student",
            email,
            password,
            role: els.roleInput.value,
            adminCode: els.adminCodeInput.value.trim()
          });
        } else {
          result = await window.CETApi.login(email, password);
        }
        await enterApp(result.user);
      } catch (err) {
        setStatus(els.authStatus, err.message, "error");
      }
    });

    els.demoBtn.addEventListener("click", async () => {
      setStatus(els.authStatus, "");
      els.emailInput.value = `student.demo+${Date.now()}@cet.edu`;
      els.passwordInput.value = "demo1234";
      try {
        const result = await window.CETApi.signup({
          name: "Fresher Demo",
          email: els.emailInput.value,
          password: els.passwordInput.value,
          role: "student"
        });
        await enterApp(result.user);
      } catch (err) {
        setStatus(els.authStatus, err.message, "error");
      }
    });
  }

  function setStatus(node, message, kind) {
    node.textContent = message;
    node.classList.remove("error", "ok");
    if (kind) node.classList.add(kind);
  }

  function showAuthView() {
    els.authView.classList.remove("hidden");
    els.appView.classList.add("hidden");
  }

  /* ---------------------------------------------------------
     Entering the app after login/signup/session restore
  --------------------------------------------------------- */
  async function enterApp(user) {
    state.user = user;
    els.authView.classList.add("hidden");
    els.appView.classList.remove("hidden");

    els.userName.textContent = user.name || "Student";
    els.userMeta.textContent = `${user.role} | ${user.email}`;
    els.welcomeLine.textContent = `Welcome, ${(user.name || "Student").split(" ")[0]}.`;

    const isAdmin = user.role === "admin";
    document.querySelector('[data-section="admin"]').classList.toggle("hidden", !isAdmin);
    els.adminLocked.classList.toggle("hidden", isAdmin);
    els.adminTools.classList.toggle("hidden", !isAdmin);

    await loadAllData();
    renderEverything();
    initMapIfNeeded();
  }

  els && (els.logoutBtnHandlerBound = false);
  function bindLogout() {
    if (!els.logoutBtn || els.logoutBtnHandlerBound) return;
    els.logoutBtn.addEventListener("click", async () => {
      try {
        await window.CETApi.logout();
      } catch {
        /* ignore network errors on logout */
      }
      state.user = null;
      showAuthView();
    });
    els.logoutBtnHandlerBound = true;
  }

  async function loadAllData() {
    const [cet, guide] = await Promise.all([
      window.CETApi.getCet(),
      window.CETApi.getGuide()
    ]);
    state.cet = cet;
    state.guide = guide;
    state.locations = cet.locations || [];
  }

  /* ---------------------------------------------------------
     Navigation
  --------------------------------------------------------- */
  function bindNav() {
    els.nav = document.getElementById("nav");
    els.nav.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-section]");
      if (!btn) return;
      goToSection(btn.dataset.section);
    });
    bindLogout();
  }

  function goToSection(name) {
    document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("active", b.dataset.section === name));
    document.querySelectorAll(".section").forEach((s) => s.classList.toggle("active", s.id === name));
    const titles = {
      overview: "Overview",
      academics: "Academics",
      campus: "Campus Map",
      community: "Community",
      life: "Student Life",
      admin: "Admin Panel"
    };
    els.pageTitle.textContent = titles[name] || "Overview";
    els.searchResults.classList.add("hidden");
    if (name === "campus") {
      setTimeout(() => state.map && state.map.invalidateSize(), 60);
    }
  }

  /* ---------------------------------------------------------
     Render everything once data is loaded
  --------------------------------------------------------- */
  function renderEverything() {
    renderOverview();
    renderAcademics();
    renderCommunity();
    renderLife();
    renderLocationFilters();
    renderLocationList();
    renderRouteOptions();
    renderAdminForm();
  }

  function renderOverview() {
    const guide = state.guide || {};
    els.checklist.innerHTML = (guide.checklist || [])
      .map((item) => `<label class="chip"><input type="checkbox">${escapeHtml(item)}</label>`)
      .join("");

    const features = [
      { tag: "Academics", title: "Semester study material", body: "Subjects, notes, and the shared drive folder for your semester." },
      { tag: "Campus Map", title: "Find any building", body: "Search departments, hostels, and labs, then draw a walking route." },
      { tag: "Community", title: "Clubs & WhatsApp groups", body: "Join the fresher group and see upcoming fests and events." },
      { tag: "Student Life", title: "Hostel & transit info", body: "Library timing, hostel contacts, and campus bus routes." }
    ];
    els.featureGrid.innerHTML = features
      .map(
        (f) => `
        <div class="feature-card">
          <span class="tag">${escapeHtml(f.tag)}</span>
          <h3>${escapeHtml(f.title)}</h3>
          <p>${escapeHtml(f.body)}</p>
        </div>`
      )
      .join("");
  }

  function renderAcademics() {
    const guide = state.guide || {};
    const academic = guide.academic || {};
    const semesters = Object.keys(academic);

    els.semesterSelect.innerHTML = semesters
      .map((key) => `<option value="${escapeAttr(key)}">${escapeHtml(key)}</option>`)
      .join("");
    els.driveLink.href = guide.driveLink || "#";

    els.semesterCards.innerHTML = semesters
      .map((key) => {
        const item = academic[key] || {};
        const subjects = (item.subjects || []).map((s) => `<li>${escapeHtml(s)}</li>`).join("");
        return `
          <div class="semester-card">
            <h3>${escapeHtml(key)}</h3>
            <p class="item-meta">${escapeHtml(item.notes || "")}</p>
            <ul>${subjects}</ul>
          </div>`;
      })
      .join("");
  }

  function renderCommunity() {
    const guide = state.guide || {};
    els.clubsText.textContent = guide.clubs || "";
    els.whatsappLink.href = guide.whatsapp || "#";
    els.eventsList.innerHTML = (guide.events || []).map((e) => `<li>${escapeHtml(e)}</li>`).join("");
    els.adviceList.innerHTML = (guide.advice || []).map((a) => `<li>${escapeHtml(a)}</li>`).join("");
  }

  function renderLife() {
    const guide = state.guide || {};
    els.libraryTiming.textContent = guide.libraryTiming || "";
    els.libraryNotes.textContent = guide.libraryNotes || "";
    els.hostelText.textContent = guide.hostel || "";
    els.transportText.textContent = guide.transport || "";
    els.contactsText.textContent = guide.contacts || "";
  }

  /* ---------------------------------------------------------
     Campus map
  --------------------------------------------------------- */
  function initMapIfNeeded() {
    if (state.map || typeof L === "undefined") return;
    state.map = L.map("map", { zoomControl: true }).setView(CAMPUS_CENTER, 17);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 21,
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(state.map);
    renderMarkers();
    bindMapControls();
  }

  function colorFor(place) {
    return CATEGORY_COLORS[place.icon] || CATEGORY_COLORS[place.category] || CATEGORY_COLORS.Other;
  }

  function markerIcon(place) {
    const color = colorFor(place);
    const letter = (place.category || "Other").slice(0, 1).toUpperCase();
    return L.divIcon({
      className: "cet-marker",
      html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:3px solid #fff;box-shadow:0 6px 14px rgba(5,43,84,.3);display:grid;place-items:center"><span style="transform:rotate(45deg);color:#fff;font-size:11px;font-weight:800">${letter}</span></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 28],
      popupAnchor: [0, -26]
    });
  }

  function googleMapsLink(place) {
    return `https://www.google.com/maps/search/?api=1&query=${Number(place.lat).toFixed(7)},${Number(place.lng).toFixed(7)}`;
  }

  function popupHtml(place) {
    const note = place.note ? `<div>${escapeHtml(place.note)}</div>` : "";
    return `
      <strong>${escapeHtml(place.name)}</strong><br>
      <span style="color:#657286;font-size:12px">${escapeHtml(place.category)}</span>
      ${note ? `<p style="margin:6px 0;font-size:12.5px">${note}</p>` : ""}
      <a href="${escapeAttr(googleMapsLink(place))}" target="_blank" rel="noopener">Open in Google Maps</a>
    `;
  }

  function renderMarkers() {
    if (!state.map) return;
    state.markers.forEach((m) => m.remove());
    state.markers = new Map();
    getFilteredLocations().forEach((place) => {
      const marker = L.marker([place.lat, place.lng], { icon: markerIcon(place) })
        .addTo(state.map)
        .bindPopup(popupHtml(place));
      marker.on("click", () => focusLocation(place.id));
      state.markers.set(place.id, marker);
    });
  }

  function renderLocationFilters() {
    const categories = ["All", ...new Set(state.locations.map((p) => p.category || "Other"))].sort((a, b) => (a === "All" ? -1 : a.localeCompare(b)));
    els.categoryFilter.innerHTML = categories
      .map((c) => `<option value="${escapeAttr(c)}">${c === "All" ? "All Categories" : escapeHtml(c)}</option>`)
      .join("");
  }

  function getFilteredLocations() {
    const category = els.categoryFilter.value || "All";
    const query = (els.locationSearch.value || "").trim().toLowerCase();
    return state.locations
      .filter((p) => {
        const matchesCategory = category === "All" || p.category === category;
        const haystack = `${p.name} ${p.category} ${p.note || ""}`.toLowerCase();
        return matchesCategory && (!query || haystack.includes(query));
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function renderLocationList() {
    const result = getFilteredLocations();
    if (!result.length) {
      els.locationList.innerHTML = `<p class="item-meta">No matching locations.</p>`;
      return;
    }
    els.locationList.innerHTML = result
      .map((place) => {
        const color = colorFor(place);
        return `
        <article class="location-card" data-id="${escapeAttr(place.id)}" tabindex="0">
          <div class="location-name">${escapeHtml(place.name)}</div>
          <div class="location-meta">
            <span class="chip" style="background:transparent;padding:0"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:6px"></span>${escapeHtml(place.category)}</span>
            <span>${Number(place.lat).toFixed(4)}, ${Number(place.lng).toFixed(4)}</span>
          </div>
        </article>`;
      })
      .join("");
    els.locationList.querySelectorAll(".location-card").forEach((card) => {
      card.addEventListener("click", () => focusLocation(card.dataset.id));
    });
  }

  function renderRouteOptions() {
    const sorted = state.locations.slice().sort((a, b) => a.name.localeCompare(b.name));
    const options = sorted.map((p) => `<option value="${escapeAttr(p.id)}">${escapeHtml(p.name)}</option>`).join("");
    els.routeFrom.innerHTML = options;
    els.routeTo.innerHTML = options;
    if (sorted[1]) els.routeTo.value = sorted[1].id;
  }

  function focusLocation(id) {
    const place = state.locations.find((p) => p.id === id);
    if (!place || !state.map) return;
    state.map.setView([place.lat, place.lng], 18, { animate: true });
    const marker = state.markers.get(id);
    if (marker) marker.openPopup();
  }

  function bindMapControls() {
    els.locationSearch.addEventListener("input", () => {
      renderLocationList();
      renderMarkers();
    });
    els.categoryFilter.addEventListener("change", () => {
      renderLocationList();
      renderMarkers();
    });
    els.fitBtn.addEventListener("click", () => {
      if (!state.markers.size) return;
      const group = L.featureGroup([...state.markers.values()]);
      state.map.fitBounds(group.getBounds().pad(0.15));
    });
    els.routeBtn.addEventListener("click", drawRoute);
  }

  function drawRoute() {
    const from = state.locations.find((p) => p.id === els.routeFrom.value);
    const to = state.locations.find((p) => p.id === els.routeTo.value);
    if (!from || !to) {
      els.routeSummary.textContent = "Pick both a start and a destination.";
      return;
    }
    if (state.routeLine) {
      state.routeLine.remove();
      state.routeLine = null;
    }
    state.routeLine = L.polyline(
      [
        [from.lat, from.lng],
        [to.lat, to.lng]
      ],
      { color: "#083E75", weight: 4, opacity: 0.85, dashArray: "2 8" }
    ).addTo(state.map);
    state.map.fitBounds(state.routeLine.getBounds().pad(0.3));

    const distanceMeters = haversine(from.lat, from.lng, to.lat, to.lng);
    const walkMinutes = Math.max(1, Math.round((distanceMeters / 1.3) / 60));
    els.routeSummary.innerHTML = `Straight-line distance from <strong>${escapeHtml(from.name)}</strong> to <strong>${escapeHtml(to.name)}</strong>: ~${Math.round(distanceMeters)} m (about ${walkMinutes} min walking). For turn-by-turn directions, use <a href="${escapeAttr(walkingDirectionsLink(from, to))}" target="_blank" rel="noopener">Google Maps</a>.`;
  }

  function walkingDirectionsLink(from, to) {
    return `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=walking`;
  }

  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /* ---------------------------------------------------------
     Global search across guide content + locations
  --------------------------------------------------------- */
  function bindGlobalSearch() {
    els.globalSearch = document.getElementById("globalSearch");
    els.globalSearch.addEventListener("input", () => {
      const query = els.globalSearch.value.trim().toLowerCase();
      if (!query) {
        els.searchResults.classList.add("hidden");
        return;
      }
      const matches = [];
      state.locations.forEach((p) => {
        if (`${p.name} ${p.category}`.toLowerCase().includes(query)) {
          matches.push({ label: `${p.name} — Campus Map`, section: "campus" });
        }
      });
      const guide = state.guide || {};
      (guide.events || []).forEach((e) => {
        if (e.toLowerCase().includes(query)) matches.push({ label: `${e} — Community`, section: "community" });
      });
      (guide.advice || []).forEach((a) => {
        if (a.toLowerCase().includes(query)) matches.push({ label: `${a} — Community`, section: "community" });
      });

      els.searchResults.classList.remove("hidden");
      els.searchResults.innerHTML = matches.length
        ? matches
            .slice(0, 8)
            .map((m, idx) => `<div class="result-item" data-section="${escapeAttr(m.section)}" data-idx="${idx}" style="cursor:pointer">${escapeHtml(m.label)}</div>`)
            .join("")
        : `<div class="result-item">No matches found.</div>`;

      els.searchResults.querySelectorAll(".result-item[data-section]").forEach((row) => {
        row.addEventListener("click", () => {
          goToSection(row.dataset.section);
          els.globalSearch.value = "";
          els.searchResults.classList.add("hidden");
        });
      });
    });
  }

  /* ---------------------------------------------------------
     Admin tools
  --------------------------------------------------------- */
  function renderAdminForm() {
    if (state.user && state.user.role !== "admin") return;
    const guide = state.guide || {};
    els.editLibraryTiming.value = guide.libraryTiming || "";
    els.editLibraryNotes.value = guide.libraryNotes || "";
    els.editFaculty.value = guide.faculty || "";
    els.editClubs.value = guide.clubs || "";
  }

  function bindAdminForms() {
    els.saveGuideBtn = document.getElementById("saveGuideBtn");
    els.saveGuideBtn.addEventListener("click", async () => {
      try {
        const updated = {
          ...state.guide,
          libraryTiming: els.editLibraryTiming.value,
          libraryNotes: els.editLibraryNotes.value,
          faculty: els.editFaculty.value,
          clubs: els.editClubs.value
        };
        state.guide = await window.CETApi.saveGuide(updated);
        renderLife();
        renderCommunity();
        setStatus(els.adminStatus, "Guide information saved.", "ok");
      } catch (err) {
        setStatus(els.adminStatus, err.message, "error");
      }
    });

    els.saveLocationBtn = document.getElementById("saveLocationBtn");
    els.saveLocationBtn.addEventListener("click", async () => {
      try {
        const payload = {
          name: els.editLocationName.value.trim(),
          category: els.editLocationCategory.value.trim() || "Other",
          lat: Number(els.editLocationLat.value),
          lng: Number(els.editLocationLng.value),
          note: els.editLocationNote.value.trim()
        };
        if (!payload.name || !Number.isFinite(payload.lat) || !Number.isFinite(payload.lng)) {
          setStatus(els.adminStatus, "Name, latitude and longitude are required.", "error");
          return;
        }
        const created = await window.CETApi.createLocation(payload);
        state.locations = [created, ...state.locations];
        renderLocationFilters();
        renderLocationList();
        renderRouteOptions();
        renderMarkers();
        setStatus(els.adminStatus, `"${created.name}" added to the map.`, "ok");
      } catch (err) {
        setStatus(els.adminStatus, err.message, "error");
      }
    });

    els.newLocationBtn = document.getElementById("newLocationBtn");
    els.newLocationBtn.addEventListener("click", () => {
      els.editLocationName.value = "";
      els.editLocationCategory.value = "";
      els.editLocationLat.value = "";
      els.editLocationLng.value = "";
      els.editLocationNote.value = "";
      setStatus(els.adminStatus, "Ready to add a new location.", "ok");
    });
  }

  /* ---------------------------------------------------------
     Helpers
  --------------------------------------------------------- */
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));
  }
  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, "&#096;");
  }
})();
