"use strict";

const $ = (selector) => document.querySelector(selector);
const notice = (message) => {
  const el = $("#customer-map-dialog")?.open ? $("#map-notice") : $("#notice");
  if (el) el.textContent = message;
};
let map, marker, infoWindow, currentPosition;
let mapsLoaded = false;
let mapsLoadFailed = false;
let mapsAuthorizationFailed = false;
let checkinMapReady = false;
let checkinLocationVersion = 0;
let customerMarkers = [];

window.gm_authFailure = () => {
  mapsAuthorizationFailed = true;
  notice("Google Maps authorization failed. Please contact IT.");
};

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/service-worker").catch(() => notice("App installation support is unavailable."));
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json();
  if (data.login) {
    if (!options.signal?.aborted) location.href = "/";
    throw new Error(data.error);
  }
  if (!response.ok) {
    const error = new Error(data.error || "Request failed.");
    error.validation = data.validation === true;
    error.missing = data.missing === true;
    throw error;
  }
  return data;
}

const loginForm = $("#login-form");
if (loginForm) loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector("button");
  button.disabled = true;
  try {
    await api("/api/login", {method: "POST", body: JSON.stringify({
      pin: loginForm.pin.value,
      employee_id: loginForm.querySelector("#employee")?.value,
    })});
    location.href = "/";
  } catch (error) { notice(error.message); }
  finally { button.disabled = false; }
});

window.mapsReady = () => {
  mapsLoaded = true;
  if (!$("#map")) return;
  if ($("#customer-map-dialog") && !$("#customer-map-dialog").open) return;
  initializeMap();
};

function initializeMap() {
  if (map) return;
<<<<<<< HEAD
  const zoom = $("#customer-form") ? 20 : $("#checkin-form") ? 18 : 15;
  map = new google.maps.Map($("#map"), {center: {lat: 11.5564, lng: 104.9282}, zoom, mapTypeControl: false, streetViewControl: false});
=======
  map = new google.maps.Map($("#map"), {center: {lat: 11.5564, lng: 104.9282}, zoom: $("#checkin-form") ? 18 : 14, mapTypeControl: false, streetViewControl: false});
>>>>>>> 06cee07 (打卡时，不再一次性摘取300个客户，只拉取附近100米的客户)
  infoWindow = new google.maps.InfoWindow();
  if ($("#customer-form")) {
    map.addListener("click", (event) => setPosition(event.latLng.lat(), event.latLng.lng()));
    showCommittedLocation();
    return;
  }
  if ($("#checkin-form")) {
    notice("Map is loading…");
    google.maps.event.addListenerOnce(map, "idle", () => {
      checkinMapReady = true;
      locate();
    });
  } else {
    locate();
  }
}

let pendingLocation = null;
function committedLocation() {
  const lat = $("#latitude")?.value, lng = $("#longitude")?.value;
  if (!lat || !lng) return null;
  return {lat: Number(lat), lng: Number(lng), accuracy: $("#accuracy").value};
}

function updateLocationSummary() {
  const label = $("#selected-location");
  if (!label) return;
  const location = committedLocation();
  label.textContent = location ? `📍 ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : "Select location on map";
}

function showCommittedLocation() {
  pendingLocation = null;
  $("#confirm-location").disabled = true;
  const location = committedLocation();
  if (location) setPosition(location.lat, location.lng, location.accuracy);
  else {
    if (marker) marker.setVisible(false);
    locate();
  }
}

const customerMapDialog = $("#customer-map-dialog");
if (customerMapDialog) {
  $("#open-customer-map").addEventListener("click", () => {
    customerMapDialog.showModal();
    $("#map-notice").textContent = "";
    if (mapsAuthorizationFailed) {
      notice("Google Maps authorization failed. Please contact IT.");
    } else if (mapsLoadFailed && !mapsLoaded) {
      notice("Map failed to load. Check your connection and Google Maps key.");
    } else if (!mapsLoaded) {
      notice("Map is loading. Please wait or check your connection.");
    } else if (!map) {
      initializeMap();
    } else if ($("#customer-form")) {
      google.maps.event.trigger(map, "resize");
      showCommittedLocation();
    } else {
      google.maps.event.trigger(map, "resize");
      if ($("#checkin-form")) locate();
      else if (currentPosition) map.panTo({lat: currentPosition.latitude, lng: currentPosition.longitude});
    }
  });
  $("#close-customer-map").addEventListener("click", () => customerMapDialog.close());
  customerMapDialog.addEventListener("close", () => {
    if (infoWindow) infoWindow.close();
    $("#open-customer-map").focus();
  });
}

function customerPinIcon(color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="44" viewBox="0 0 32 44">` +
    `<path d="M16 1.5C8 1.5 1.5 8 1.5 16c0 10.6 12.4 24.6 13.4 25.7a1.5 1.5 0 0 0 2.2 0C18.1 40.6 30.5 26.6 30.5 16 30.5 8 24 1.5 16 1.5z" fill="${color}" stroke="#fff" stroke-width="2.5"/>` +
    `<circle cx="16" cy="16" r="5.5" fill="#fff"/></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(32, 44),
    // The pin's tip marks the customer's exact location.
    anchor: new google.maps.Point(16, 42),
  };
}

function setPosition(lat, lng, accuracy) {
  if ($("#customer-form")) {
    // The form keeps its location only after the user confirms it.
    pendingLocation = {lat, lng, accuracy: accuracy ?? ""};
    $("#confirm-location").disabled = false;
  }
  if (!marker) {
    marker = new google.maps.Marker({map, draggable: Boolean($("#customer-form"))});
    marker.addListener("dragend", (event) => setPosition(event.latLng.lat(), event.latLng.lng()));
  }
  marker.setPosition({lat, lng});
  marker.setVisible(true);
  map.panTo({lat, lng});
  $("#location-status").textContent = `Location: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

$("#confirm-location")?.addEventListener("click", () => {
  if (!pendingLocation) return;
  $("#latitude").value = pendingLocation.lat;
  $("#longitude").value = pendingLocation.lng;
  $("#accuracy").value = pendingLocation.accuracy;
  pendingLocation = null;
  updateLocationSummary();
  saveDraft($("#customer-form"));
  customerMapDialog.close();
});

function locate() {
  if (!mapsLoaded) { notice("Map is not loaded. Check your connection and Maps configuration."); return; }
  if ($("#checkin-form") && !checkinMapReady) { notice("Map is loading…"); return; }
  if (!navigator.geolocation) { notice("Location is not supported on this device."); return; }
  const checkin = Boolean($("#checkin-form"));
  const version = checkin ? ++checkinLocationVersion : null;
  if (checkin) {
    customerMarkers.forEach((item) => item.setMap(null));
    customerMarkers = [];
    infoWindow.close();
  }
  $("#location-status").textContent = "Finding location…";
  navigator.geolocation.getCurrentPosition(async (position) => {
    if (checkin && version !== checkinLocationVersion) return;
    currentPosition = position.coords;
    setPosition(position.coords.latitude, position.coords.longitude, position.coords.accuracy);
    if ($("#nearby-page") || $("#filter") || $("#checkin-form")) await loadNearby();
  }, (error) => {
    if (checkin && version !== checkinLocationVersion) return;
    $("#location-status").textContent = `Location unavailable: ${error.message}`;
  },
  {enableHighAccuracy: true, timeout: 20000, maximumAge: 0});
}

function freshPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error("Location is not supported on this device.")); return; }
    navigator.geolocation.getCurrentPosition(resolve, reject, {enableHighAccuracy: true, timeout: 20000, maximumAge: 0});
  });
}

$("#locate")?.addEventListener("click", locate);
$("#filter")?.addEventListener("change", loadNearby);
if ($("#map")) setTimeout(() => {
  if (!mapsLoaded) {
    mapsLoadFailed = true;
    if (!customerMapDialog || customerMapDialog.open) notice("Map failed to load. Check your connection and Google Maps key.");
  }
}, 15000);

async function loadNearby() {
  if (!currentPosition) return;
  const checkin = Boolean($("#checkin-form"));
  const version = checkinLocationVersion;
  notice("Loading customers…");
  try {
    const params = new URLSearchParams({lat: currentPosition.latitude, lon: currentPosition.longitude});
    if (!checkin) params.set("filter", $("#filter")?.value || "all");
    const data = await api(`${checkin ? "/api/checkin/customers" : "/api/nearby"}?${params}`);
    if (checkin && version !== checkinLocationVersion) return;
    customerMarkers.forEach((item) => item.setMap(null));
    customerMarkers = [];
    for (const customer of data.customers) {
      const lat = Number(customer.partner_latitude), lng = Number(customer.partner_longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || customer.partner_latitude === false || customer.partner_longitude === false) continue;
      const pin = new google.maps.Marker({
        map, position: {lat, lng}, title: customer.name,
        icon: customerPinIcon(checkin || customer.mine ? "#1769aa" : "#dc7028"),
      });
      pin.addListener("click", () => showCustomer(customer, pin));
      customerMarkers.push(pin);
    }
    notice(checkin ? `${customerMarkers.length} customers within 100 m.`
      : data.limit_reached ? "Showing up to 300 customers." : `${data.customers.length} customers found.`);
  } catch (error) {
    if (checkin && version !== checkinLocationVersion) return;
    notice(error.message);
  }
}

function showCustomer(customer, pin) {
  const card = document.createElement("div");
  card.className = "map-card";
  const title = document.createElement("strong");
  title.textContent = customer.name;
  card.append(title);
  if (customer.image_512) {
    const image = document.createElement("img");
    image.src = `data:image/png;base64,${customer.image_512}`;
    image.alt = "Customer";
    image.className = "card-photo";
    card.append(image);
  }
  if (customer.barcode) {
    const barcode = document.createElement("p");
    barcode.textContent = `Barcode: ${customer.barcode}`;
    card.append(barcode);
  }
  if ($("#checkin-form")) {
    const select = document.createElement("button");
    select.type = "button";
    select.textContent = "Select customer";
    select.className = "app-button primary";
    select.addEventListener("click", () => {
      $("#partner_id").value = customer.id;
      $("#selected-customer").textContent = customer.name;
      customerMapDialog.close();
    });
    card.append(select);
  } else {
    const link = document.createElement("a");
    const destination = `${customer.partner_latitude},${customer.partner_longitude}`;
    link.href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    link.textContent = "Navigate";
    link.className = "app-button secondary";
    link.target = "_blank";
    link.rel = "noopener";
    card.append(link);
  }
  infoWindow.setContent(card);
  infoWindow.open({map, anchor: pin});
}

const phone = $("#phone");
if (phone) phone.addEventListener("input", () => {
  let digits = phone.value.replace(/\D/g, "");
  if (digits && !digits.startsWith("0")) digits = `0${digits}`;
  digits = digits.slice(0, 10);
  phone.value = digits.slice(0, 3)
    + (digits.length > 3 ? ` ${digits.slice(3, 6)}` : "")
    + (digits.length > 6 ? ` ${digits.slice(6)}` : "");
});

function values(form) {
  const data = new FormData(form);
  return Object.fromEntries(data.entries());
}

document.querySelectorAll(".photo-picker").forEach((picker) => {
  const input = picker.querySelector('input[type="file"]');
  const previews = picker.querySelector(".photo-previews");
  const add = picker.querySelector(".photo-add");
  const maxPhotos = input.multiple ? 3 : 1;
  let files = [];
  let urls = [];

  function render() {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls = [];
    previews.replaceChildren();
    files.forEach((file, index) => {
      const item = document.createElement("div");
      item.className = "photo-preview";
      const image = document.createElement("img");
      image.alt = `Selected photo ${index + 1}`;
      image.src = URL.createObjectURL(file);
      urls.push(image.src);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "photo-remove";
      remove.setAttribute("aria-label", `Remove photo ${index + 1}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        files.splice(index, 1);
        syncInput();
        render();
      });
      item.append(image, remove);
      previews.append(item);
    });
    add.hidden = files.length >= maxPhotos;
  }

  function syncInput() {
    const selection = new DataTransfer();
    files.forEach((file) => selection.items.add(file));
    input.files = selection.files;
  }

  input.addEventListener("change", () => {
    const selected = [...input.files];
    if (files.length + selected.length > maxPhotos) {
      notice(`Select up to ${maxPhotos} photos.`);
    } else {
      files = files.concat(selected);
    }
    syncInput();
    render();
  });
});

function photoBase64(file) {
  if (!file) return Promise.resolve("");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(new Error("Could not read the selected photo."));
    reader.readAsDataURL(file);
  });
}

function operationKey(kind) { return `sales-pwa-${kind}-operation`; }
function reference() { return crypto.randomUUID(); }
function setStatus(message) { $("#operation-status").textContent = message; }
function uncertainStatus(token, detail = "") {
  setStatus(`Outcome not confirmed (reference ${token}). You can submit again, but this may create a duplicate.${detail ? ` ${detail}` : ""}`);
}
function setBusy(form, busy) {
  form.querySelector("#submit").disabled = busy;
  form.querySelectorAll('.photo-picker input[type="file"], .photo-remove')
    .forEach((control) => { control.disabled = busy; });
}

const checkinSuccess = $("#checkin-success");
if (checkinSuccess && sessionStorage.getItem("sales-pwa-checkin-success")) {
  sessionStorage.removeItem("sales-pwa-checkin-success");
  checkinSuccess.hidden = false;
}

function finishCheckin() {
  sessionStorage.setItem("sales-pwa-checkin-success", "1");
  localStorage.removeItem(operationKey("checkin"));
  location.replace("/");
}

function restoreOperation(form, kind) {
  const token = localStorage.getItem(operationKey(kind));
  if (!token) return () => {};
  const controller = new AbortController();
  let active = true;
  setStatus(`Checking previous submission (reference ${token}). You can submit again, but this may create a duplicate.`);
  async function restore() {
    try {
      const result = await api(`/api/operations/${encodeURIComponent(token)}`, {signal: controller.signal});
      if (!active) return;
      if (result.status === "success" && kind === "customer" && performance.getEntriesByType("navigation")[0]?.type !== "reload") {
        localStorage.removeItem(operationKey(kind));
        setStatus("Previous customer was created. Start a new customer.");
      } else if (result.status === "success" && kind === "customer") {
        form.dataset.token = token;
        form.dataset.partnerId = result.partner_id;
        $("#photo").required = false;
        setStatus(`Customer created: #${result.partner_id}. You can edit on this page.`);
        $("#submit").textContent = "Update customer";
      } else if (result.status === "failed") {
        localStorage.removeItem(operationKey(kind));
        setStatus(`Request failed (${token}). ${result.detail || ""} You may try again.`);
      } else if (result.status === "success") {
        finishCheckin();
      } else {
        uncertainStatus(token);
      }
    } catch (error) {
      if (!active) return;
      if (error.missing) {
        localStorage.removeItem(operationKey(kind));
        setStatus("The previous submission was not found. You can submit again, but this may create a duplicate.");
      } else {
        uncertainStatus(token, error.message);
      }
    }
  }
  restore();
  return () => { active = false; controller.abort(); };
}

const customerForm = $("#customer-form");
function saveDraft(form) {
  const fields = {};
  for (const element of form.elements) {
    if (!element.name || element.type === "file") continue;
    if (element.type === "radio" && !element.checked) continue;
    fields[element.name] = element.value;
  }
  sessionStorage.setItem("sales-pwa-customer-draft", JSON.stringify(fields));
}

if (customerForm) {
  const isReload = performance.getEntriesByType("navigation")[0]?.type === "reload";
  if (isReload) {
    const draft = JSON.parse(sessionStorage.getItem("sales-pwa-customer-draft") || "{}");
    for (const [name, value] of Object.entries(draft)) {
      for (const field of customerForm.querySelectorAll(`[name="${CSS.escape(name)}"]`)) {
        if (field.type === "radio") field.checked = field.value === value;
        else field.value = value;
      }
    }
    if (Object.keys(draft).length) notice("Draft restored. Please reselect any photo if needed.");
  } else {
    sessionStorage.removeItem("sales-pwa-customer-draft");
  }
  updateLocationSummary();
  customerForm.addEventListener("input", () => saveDraft(customerForm));
  customerForm.addEventListener("change", () => saveDraft(customerForm));
  const cancelRestore = restoreOperation(customerForm, "customer");
  customerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = values(customerForm);
    const digits = (input.phone || "").replace(/\D/g, "");
    if (!digits) { notice("Phone is required."); return; }
    if (digits && (digits.length < 8 || digits.length > 10)) { notice("Phone must contain 8–10 digits including the leading 0."); return; }
    if (!input.latitude || !input.longitude) { notice("Select a customer location."); return; }
    cancelRestore();
    setBusy(customerForm, true);
    notice("");
    let payload;
    try {
      payload = {...input, phone: digits ? `+855${digits.slice(1)}` : "",
        tags: [...customerForm.querySelectorAll("select[name^='tag_']")].filter((s) => s.value).map((s) => Number(s.value)),
        photo: await photoBase64($("#photo").files[0])};
    } catch (error) { notice(`Image preparation failed: ${error.message}`); setBusy(customerForm, false); return; }
    const editing = Boolean(customerForm.dataset.partnerId);
    const token = editing ? customerForm.dataset.token : reference();
    payload.token = token;
    if (!editing) localStorage.setItem(operationKey("customer"), token);
    setStatus(editing ? "Updating…" : "Creating…");
    try {
      const result = await api(editing ? `/api/customer/${token}` : "/api/customer",
        {method: editing ? "PUT" : "POST", body: JSON.stringify(payload)});
      if (result.status === "success") {
        if (payload.photo) {
          $("#photo").required = false;
        }
        customerForm.dataset.partnerId = result.partner_id;
        customerForm.dataset.token = token;
        $("#submit").textContent = "Update customer";
        setStatus(`Saved customer #${result.partner_id}.`);
        setBusy(customerForm, false);
      } else if (result.status === "failed") {
        localStorage.removeItem(operationKey("customer"));
        setStatus(`Request failed (${token}). ${result.detail || ""} You may try again.`);
        setBusy(customerForm, false);
      } else {
        uncertainStatus(token);
        setBusy(customerForm, false);
      }
    } catch (error) {
      if (error.validation) {
        if (!editing) localStorage.removeItem(operationKey("customer"));
        setStatus(error.message);
      } else if (editing) setStatus(`Update outcome may be unknown. Check Odoo before retrying. ${error.message}`);
      else uncertainStatus(token, error.message);
      setBusy(customerForm, false);
    }
  });
  document.querySelectorAll("a[href='/']").forEach((a) => a.addEventListener("click", () => {
    if (customerForm.dataset.partnerId) localStorage.removeItem(operationKey("customer"));
  }));
}

const checkinForm = $("#checkin-form");
if (checkinForm) {
  const cancelRestore = restoreOperation(checkinForm, "checkin");
  checkinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!$("#partner_id").value) { notice("Select a customer."); return; }
    const files = [...$("#visit-photo").files];
    if (files.length < 1 || files.length > 3) { notice("Select 1 to 3 TimeMark photos."); return; }
    if (files.some((file) => file.size > 20 * 1024 * 1024)) { notice("Each photo must be 20 MB or smaller."); return; }
    cancelRestore();
    setBusy(checkinForm, true);
    notice("");
    $("#download-timemark").hidden = true;
    let photos;
    try {
      setStatus("Getting current location…");
      currentPosition = (await freshPosition()).coords;
      photos = await Promise.all(files.map(photoBase64));
    } catch (error) { notice(`Location or image preparation failed: ${error.message}`); setStatus(""); setBusy(checkinForm, false); return; }
    const token = reference();
    localStorage.setItem(operationKey("checkin"), token);
    const payload = {...values(checkinForm), token, photos, latitude: currentPosition.latitude,
      longitude: currentPosition.longitude, accuracy: currentPosition.accuracy};
    setStatus("Submitting check-in…");
    try {
      const result = await api("/api/checkin", {method: "POST", body: JSON.stringify(payload)});
      if (result.status === "success") {
        finishCheckin();
      } else if (result.status === "failed") {
        localStorage.removeItem(operationKey("checkin"));
        setStatus(`Check-in failed (${token}). ${result.detail || ""}`);
        setBusy(checkinForm, false);
      } else {
        uncertainStatus(token);
        setBusy(checkinForm, false);
      }
    } catch (error) {
      if (error.validation) {
        localStorage.removeItem(operationKey("checkin"));
        setStatus(error.message);
        $("#download-timemark").hidden = false;
        setBusy(checkinForm, false);
      } else {
        uncertainStatus(token, error.message);
        setBusy(checkinForm, false);
      }
    }
  });
}
