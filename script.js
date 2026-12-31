const fileInput = document.getElementById("fileInput");
const canvas = document.getElementById("canvas");
const stageScroll = document.querySelector(".stage-scroll");
const photoList = document.getElementById("photoList");
const photoCount = document.getElementById("photoCount");
const emptyState = document.getElementById("emptyState");
const downloadButton = document.getElementById("downloadButton");
const canvasColor = document.getElementById("canvasColor");
const spacingInput = document.getElementById("spacing");
const radiusInput = document.getElementById("radius");
const spacingValue = document.getElementById("spacingValue");
const radiusValue = document.getElementById("radiusValue");

const allPhotos = [];
const photos = [];
const yearFilter = document.getElementById("yearFilter");
const monthFilter = document.getElementById("monthFilter");
const dateSort = document.getElementById("dateSort");
const pageSizeSelect = document.getElementById("pageSize");
const pageStatus = document.getElementById("pageStatus");
const previousPageButton = document.getElementById("previousPage");
const nextPageButton = document.getElementById("nextPage");
const progressWrap = document.getElementById("uploadProgress");
const progressBar = document.getElementById("uploadProgressBar");
const progressText = document.getElementById("uploadProgressText");
let layout = "scrapbook";
let zoom = 80;
let history = [];
let historyIndex = -1;
let activeRecap = null;
let pageIndex = 0;

function getPageSize() {
  return pageSizeSelect.value === "all" ? Math.max(photos.length, 1) : Number(pageSizeSelect.value);
}

function getVisiblePhotos() {
  const pageSize = getPageSize();
  return photos.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
}

function updatePageControls() {
  const pageSize = getPageSize();
  const totalPages = Math.max(1, Math.ceil(photos.length / pageSize));
  pageIndex = Math.min(pageIndex, totalPages - 1);
  const first = photos.length ? pageIndex * pageSize + 1 : 0;
  const last = Math.min((pageIndex + 1) * pageSize, photos.length);
  const allMode = pageSizeSelect.value === "all";
  pageStatus.textContent = photos.length
    ? allMode
      ? `All ${photos.length.toLocaleString()} photos · scroll to see more`
      : `Page ${pageIndex + 1} of ${totalPages} · ${first}–${last} / ${photos.length}`
    : "No photos";
  previousPageButton.disabled = allMode || pageIndex === 0;
  nextPageButton.disabled = allMode || pageIndex >= totalPages - 1;
  photoCount.textContent = photos.length.toLocaleString();
}

function saveHistory() {
  history = history.slice(0, historyIndex + 1);
  history.push({
    photos: allPhotos.slice(),
    layout,
    color: canvasColor.value,
    spacing: spacingInput.value,
    radius: radiusInput.value
  });
  historyIndex = history.length - 1;
  if (history.length > 12) {
    history.shift();
    historyIndex -= 1;
  }
  updateHistoryButtons();
}

function updateHistoryButtons() {
  document.getElementById("undoButton").disabled = historyIndex <= 0;
  document.getElementById("redoButton").disabled = historyIndex >= history.length - 1;
}

function updateUploadLabel() {
  const label = document.querySelector(".upload-button strong");
  label.textContent = allPhotos.length
    ? `${allPhotos.length.toLocaleString()} photos`
    : "Upload photos";
}

function restore(state) {
  allPhotos.length = 0;
  state.photos.forEach((photo) => allPhotos.push(photo));
  updateUploadLabel();
  layout = state.layout;
  canvasColor.value = state.color;
  spacingInput.value = state.spacing;
  radiusInput.value = state.radius;
  spacingValue.textContent = `${state.spacing} px`;
  radiusValue.textContent = `${state.radius} px`;
  refreshPhotos();
  applyCanvasStyle();
  render();
}

function applyCanvasStyle() {
  canvas.style.background = canvasColor.value;
  canvas.style.gap = `${spacingInput.value}px`;
  canvas.style.padding = `${spacingInput.value}px`;
}

function render() {
  canvas.querySelectorAll(".collage-cell").forEach((cell) => cell.remove());
  updatePageControls();
  const pagePhotos = getVisiblePhotos();
  const allMode = pageSizeSelect.value === "all";
  emptyState.hidden = pagePhotos.length > 0;
  stageScroll.classList.toggle("all-photos-mode", allMode);
  downloadButton.textContent = allMode ? "Download first page" : "Download page";

  pagePhotos.forEach((photo, index) => {
    const photoNumber = pageIndex * getPageSize() + index + 1;
    const cell = document.createElement("div");
    cell.className = "collage-cell";
    cell.style.borderRadius = `${radiusInput.value}px`;

    const image = document.createElement("img");
    image.src = photo.src;
    image.alt = `Uploaded photo ${photoNumber}`;
    image.draggable = false;
    image.loading = "lazy";
    image.decoding = "async";
    cell.appendChild(image);

    if (layout === "scrapbook" && (pagePhotos.length <= 36 || allMode)) {
      const caption = document.createElement("span");
      caption.className = "photo-caption";
      caption.textContent = photo.date
        ? formatPhotoDate(photo.date)
        : `memory ${String(photoNumber).padStart(2, "0")}`;
      cell.appendChild(caption);
    }

    const remove = document.createElement("button");
    remove.className = "remove-cell";
    remove.type = "button";
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      allPhotos.splice(allPhotos.indexOf(photo), 1);
      updateUploadLabel();
      refreshYears();
      refreshPhotos();
      saveHistory();
      render();
    });
    cell.appendChild(remove);

    cell.addEventListener("click", (event) => {
      if (event.target === remove) return;
      canvas.querySelectorAll(".collage-cell").forEach((item) => item.classList.remove("selected"));
      cell.classList.add("selected");
    });

    canvas.appendChild(cell);
  });

  applyCanvasStyle();
  canvas.className = `canvas layout-${layout}`;
  canvas.dataset.mode = allMode ? "all" : "paged";
  canvas.dataset.density = !allMode && pagePhotos.length > 36
    ? "dense"
    : ((layout === "large" && pagePhotos.length > 3) || (layout === "featured" && pagePhotos.length > 4) ? "paged" : "airy");
  applyDynamicGrid(pagePhotos.length, allMode);
  renderPhotoList(pagePhotos);
}

function applyDynamicGrid(count, allMode) {
  canvas.style.gridTemplateColumns = "";
  canvas.style.gridTemplateRows = "";
  canvas.style.height = "";

  if (allMode && count) {
    const columns = 4;
    const rows = Math.ceil(count / columns);
    canvas.style.height = `${Math.max(600, rows * 200)}px`;
    canvas.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    canvas.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
    return;
  }

  if (
    (layout === "grid" && count > 4) ||
    layout === "scrapbook" ||
    (layout === "large" && count > 3) ||
    (layout === "featured" && count > 4)
  ) {
    const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
    const rows = Math.max(1, Math.ceil(count / columns));
    canvas.style.gridTemplateColumns = `repeat(${columns}, 1fr)`;
    canvas.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
  } else if (layout === "columns" && count > 3) {
    canvas.style.gridTemplateColumns = `repeat(${count}, 1fr)`;
  } else if (layout === "rows" && count > 3) {
    canvas.style.gridTemplateRows = `repeat(${count}, 1fr)`;
  } else if (layout === "featured" && count > 5) {
    const remaining = count - 4;
    const columns = Math.ceil(Math.sqrt(remaining));
    const rows = Math.ceil(remaining / columns);
    canvas.style.gridTemplateColumns = `1.4fr repeat(${columns}, 1fr)`;
    canvas.style.gridTemplateRows = `repeat(${rows + 1}, 1fr)`;
  }
}

function renderPhotoList(pagePhotos) {
  photoList.innerHTML = "";
  const visibleLimit = 120;
  pagePhotos.slice(0, visibleLimit).forEach((photo, index) => {
    const photoNumber = pageIndex * getPageSize() + index + 1;
    const item = document.createElement("div");
    item.className = "photo-item";
    item.title = `Photo ${photoNumber}`;
    const image = document.createElement("img");
    image.src = photo.src;
    image.alt = `Photo ${photoNumber}`;
    image.loading = "lazy";
    image.decoding = "async";
    item.appendChild(image);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "photo-remove";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove photo ${photoNumber}`);
    remove.addEventListener("click", () => {
      allPhotos.splice(allPhotos.indexOf(photo), 1);
      updateUploadLabel();
      refreshYears();
      refreshPhotos();
      saveHistory();
      render();
    });
    item.appendChild(remove);
    photoList.appendChild(item);
  });
  if (pagePhotos.length > visibleLimit) {
    const more = document.createElement("div");
    more.className = "photo-item photo-more";
    more.textContent = `+${pagePhotos.length - visibleLimit}`;
    more.title = `${pagePhotos.length - visibleLimit} more photos on this page`;
    photoList.appendChild(more);
  }
}

function dateFromName(name) {
  const patterns = [
    /(?:^|[^\d])(20\d{2})[-_.](0?[1-9]|1[0-2])[-_.](0?[1-9]|[12]\d|3[01])(?=[^\d]|$)/,
    /(?:^|[^\d])(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=[^\d]|$)/,
    /(?:^|[^\d])(0?[1-9]|1[0-2])[-_.](0?[1-9]|[12]\d|3[01])[-_.](20\d{2})(?=[^\d]|$)/
  ];
  for (let i = 0; i < patterns.length; i++) {
    const m = patterns[i].exec(name);
    if (!m) continue;
    const parts = i === 2 ? [m[3], m[1], m[2]] : [m[1], m[2], m[3]];
    const timeMatch = /(?:T|[ _-])(\d{2})[:._-]?(\d{2})(?:[:._-]?(\d{2}))?/.exec(name.slice(m.index + m[0].length));
    const hours = timeMatch ? Number(timeMatch[1]) : 0;
    const minutes = timeMatch ? Number(timeMatch[2]) : 0;
    const seconds = timeMatch && timeMatch[3] ? Number(timeMatch[3]) : 0;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), hours, minutes, seconds);
    if (
      date.getFullYear() === Number(parts[0]) &&
      date.getMonth() === Number(parts[1]) - 1 &&
      date.getDate() === Number(parts[2]) &&
      hours < 24 && minutes < 60 && seconds < 60
    ) return date;
  }
  return null;
}

function dateFromContext(name, entryDate) {
  const fromName = dateFromName(name);
  if (fromName) return fromName;

  const yearMatch = /(^|[\\/._ -])(20\d{2})([\\/._ -]|$)/.exec(name);
  if (entryDate instanceof Date && !Number.isNaN(entryDate.getTime())) {
    if (!yearMatch || entryDate.getFullYear() === Number(yearMatch[2])) return entryDate;
  }

  if (yearMatch) {
    const year = Number(yearMatch[2]);
    return new Date(year, 0, 1);
  }

  if (entryDate instanceof Date && !Number.isNaN(entryDate.getTime())) {
    return entryDate;
  }

  return null;
}

function formatPhotoDate(date) {
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

async function exifDate(file) {
  if (!/jpe?g/i.test(file.name)) return null;
  try {
    const data = new DataView(await file.slice(0, Math.min(file.size, 256 * 1024)).arrayBuffer());
    if (data.getUint16(0) !== 0xffd8) return null;
    let offset = 2;
    while (offset + 4 < data.byteLength) {
      if (data.getUint8(offset) !== 0xff) break;
      const marker = data.getUint8(offset + 1);
      const length = data.getUint16(offset + 2);
      if (marker === 0xe1 && data.getUint32(offset + 4) === 0x45786966) {
        const tiff = offset + 10;
        const little = data.getUint16(tiff) === 0x4949;
        const u16 = (p) => data.getUint16(p, little);
        const u32 = (p) => data.getUint32(p, little);
        const ifd = tiff + u32(tiff + 4);
        const count = u16(ifd);
        let exifIfd = 0;
        for (let i = 0; i < count; i++) {
          const entry = ifd + 2 + i * 12;
          if (u16(entry) === 0x9003 || u16(entry) === 0x0132) {
            const ptr = tiff + u32(entry + 8);
            const text = new TextDecoder().decode(new Uint8Array(data.buffer, ptr, 19)).replace(/\0.*$/, "");
            const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(text);
            if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6]));
          }
          if (u16(entry) === 0x8769) exifIfd = tiff + u32(entry + 8);
        }
        if (exifIfd) {
          const n = u16(exifIfd);
          for (let i = 0; i < n; i++) {
            const entry = exifIfd + 2 + i * 12;
            if (u16(entry) === 0x9003) {
              const ptr = tiff + u32(entry + 8);
              const text = new TextDecoder().decode(new Uint8Array(data.buffer, ptr, 19));
              const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(text);
              if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
            }
          }
        }
        return null;
      }
      offset += 2 + length;
    }
  } catch (_) { /* Malformed or nonstandard EXIF: use filename date instead. */ }
  return null;
}

function refreshPhotos() {
  const year = yearFilter.value;
  const month = monthFilter.value;
  const sorted = allPhotos.filter((photo) =>
    photo.date &&
    (year === "all" || String(photo.date.getFullYear()) === year) &&
    (month === "all" || String(photo.date.getMonth()) === month)
  );
  sorted.sort((a, b) => {
    if (!a.date || !b.date) return a.date ? -1 : b.date ? 1 : 0;
    const difference = a.date.getTime() - b.date.getTime();
    if (difference) return difference * (dateSort.value === "newest" ? -1 : 1);
    return a.name.localeCompare(b.name);
  });
  photos.length = 0;
  sorted.forEach((photo) => photos.push(photo));
  pageIndex = 0;
  render();
}

function refreshYears() {
  const selected = yearFilter.value;
  const years = Array.from(new Set(allPhotos.filter((photo) => photo.date).map((photo) => photo.date.getFullYear()))).sort((a, b) => b - a);
  yearFilter.innerHTML = '<option value="all">All years</option>';
  years.forEach((year) => {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    yearFilter.appendChild(option);
  });
  yearFilter.value = years.includes(Number(selected)) ? selected : "all";
}

async function addFiles(files) {
  const entries = Array.from(files);
  const queue = [];
  let importError = "";
  let addedCount = 0;
  progressWrap.hidden = false;
  progressBar.value = 0;
  try {
    for (const file of entries) {
      if (/\.zip$/i.test(file.name) || file.type === "application/zip" || file.type === "application/x-zip-compressed") {
        if (!window.JSZip) throw new Error("ZIP support could not load. Check your internet connection and try again.");
        progressText.textContent = `Opening ${file.name}…`;
        const zip = await JSZip.loadAsync(file, { checkCRC32: false });
        const zipFiles = Object.values(zip.files).filter((entry) => !entry.dir && /\.(jpe?g|png|gif|webp|bmp|avif|heic|tiff?)$/i.test(entry.name));
        zipFiles.forEach((entry) => queue.push({ name: entry.name, entryDate: entry.date, load: () => entry.async("blob") }));
      } else if (file.type.startsWith("image/") || /\.(jpe?g|png|gif|webp|bmp|avif|heic|tiff?)$/i.test(file.name)) {
        queue.push({ name: file.name, entryDate: file.lastModified ? new Date(file.lastModified) : null, load: async () => file });
      }
    }
    if (!queue.length) {
      progressText.textContent = "No supported images found.";
    } else {
      progressText.textContent = `Preparing ${queue.length.toLocaleString()} photos…`;
      let nextIndex = 0;
      let completed = 0;
      const worker = async () => {
        while (true) {
          const index = nextIndex++;
          if (index >= queue.length) return;
          const entry = queue[index];
          try {
            const blob = await entry.load();
            const fileName = entry.name.split("/").pop();
            const file = new File([blob], fileName, {
              type: blob.type || `image/${(fileName.split(".").pop() || "jpeg").toLowerCase()}`
            });
            const date = await exifDate(file) || dateFromContext(entry.name, entry.entryDate);
            allPhotos.push({ src: URL.createObjectURL(blob), date, name: entry.name });
            addedCount++;
          } catch (error) {
            console.warn(`Skipped unsupported image: ${entry.name}`, error);
          }

          completed++;
          if (completed % 10 === 0 || completed === queue.length) {
            progressBar.value = Math.round((completed / queue.length) * 100);
            progressText.textContent = `Reading photos ${completed.toLocaleString()} of ${queue.length.toLocaleString()}…`;
            await new Promise((resolve) => setTimeout(resolve, 0));
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, queue.length) }, () => worker()));
    }
  } catch (error) {
    importError = error.message || "Could not read the selected files.";
  }
  refreshYears();
  refreshPhotos();
  if (addedCount) saveHistory();
  updateUploadLabel();
  if (importError) progressText.textContent = importError;
  else if (addedCount) progressText.textContent = `Loaded ${addedCount.toLocaleString()} image${addedCount === 1 ? "" : "s"}`;
  setTimeout(() => { progressWrap.hidden = true; }, 2500);
}

fileInput.addEventListener("change", () => {
  addFiles(fileInput.files);
  fileInput.value = "";
});

document.querySelectorAll(".layout").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".layout").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    layout = button.dataset.layout;
    saveHistory();
    render();
  });
});

canvas.addEventListener("dragover", (event) => {
  event.preventDefault();
  canvas.classList.add("dragging");
});
canvas.addEventListener("dragleave", () => canvas.classList.remove("dragging"));
canvas.addEventListener("drop", (event) => {
  event.preventDefault();
  canvas.classList.remove("dragging");
  addFiles(event.dataTransfer.files);
});

yearFilter.addEventListener("change", refreshPhotos);
monthFilter.addEventListener("change", refreshPhotos);
dateSort.addEventListener("change", refreshPhotos);
pageSizeSelect.addEventListener("change", () => {
  pageIndex = 0;
  render();
});
previousPageButton.addEventListener("click", () => {
  if (pageIndex > 0) {
    pageIndex -= 1;
    render();
  }
});
nextPageButton.addEventListener("click", () => {
  const totalPages = Math.max(1, Math.ceil(photos.length / getPageSize()));
  if (pageIndex < totalPages - 1) {
    pageIndex += 1;
    render();
  }
});

canvasColor.addEventListener("change", () => {
  saveHistory();
  applyCanvasStyle();
});
spacingInput.addEventListener("input", () => {
  spacingValue.textContent = `${spacingInput.value} px`;
  applyCanvasStyle();
});
spacingInput.addEventListener("change", saveHistory);
radiusInput.addEventListener("input", () => {
  radiusValue.textContent = `${radiusInput.value} px`;
  render();
});
radiusInput.addEventListener("change", saveHistory);

document.getElementById("zoomOut").addEventListener("click", () => setZoom(zoom - 10));
document.getElementById("zoomIn").addEventListener("click", () => setZoom(zoom + 10));
function setZoom(value) {
  zoom = Math.max(40, Math.min(120, value));
  document.getElementById("zoomValue").textContent = `${zoom}%`;
  canvas.style.transform = `scale(${zoom / 80})`;
}

document.getElementById("undoButton").addEventListener("click", () => {
  if (historyIndex > 0) {
    historyIndex -= 1;
    restore(history[historyIndex]);
  }
  updateHistoryButtons();
});
document.getElementById("redoButton").addEventListener("click", () => {
  if (historyIndex < history.length - 1) {
    historyIndex += 1;
    restore(history[historyIndex]);
  }
  updateHistoryButtons();
});

document.getElementById("clearButton").addEventListener("click", () => {
  allPhotos.splice(0, allPhotos.length);
  photos.splice(0, photos.length);
  pageIndex = 0;
  updateUploadLabel();
  refreshYears();
  saveHistory();
  render();
});

const pagesStatus = document.getElementById("pagesStatus");
const pagesProgress = document.getElementById("pagesProgress");
const downloadPagesButton = document.getElementById("downloadPagesButton");

downloadButton.addEventListener("click", async () => {
  if (!photos.length) {
    document.getElementById("emptyState").querySelector("strong").textContent = "Add photos first";
    return;
  }

  downloadButton.disabled = true;
  downloadButton.textContent = "Rendering…";
  pagesStatus.textContent = "";
  try {
    const allMode = pageSizeSelect.value === "all";
    const pagePhotos = allMode ? photos.slice(0, 12) : getVisiblePhotos();
    const imageBlob = await renderCollageBlob(pagePhotos, (current, total) => {
      downloadButton.textContent = `Rendering ${current}/${total}`;
    });
    const link = document.createElement("a");
    const totalPages = allMode ? Math.ceil(photos.length / 12) : Math.ceil(photos.length / getPageSize());
    link.download = getPageFileName(allMode ? 0 : pageIndex, totalPages);
    link.href = URL.createObjectURL(imageBlob);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    pagesStatus.textContent = `Downloaded ${link.download}`;
  } catch (error) {
    pagesStatus.textContent = error.message || "Could not render this collage page.";
  } finally {
    downloadButton.disabled = false;
    downloadButton.textContent = pageSizeSelect.value === "all" ? "Download first page" : "Download page";
  }
});

downloadPagesButton.addEventListener("click", async () => {
  if (!photos.length) {
    pagesStatus.textContent = "Upload photos before exporting pages.";
    return;
  }
  if (!window.JSZip) {
    pagesStatus.textContent = "ZIP export could not load. Check your internet connection and try again.";
    return;
  }

  const zip = new JSZip();
  const pageSize = pageSizeSelect.value === "all" ? 12 : getPageSize();
  const totalPages = Math.ceil(photos.length / pageSize);
  downloadPagesButton.disabled = true;
  pagesProgress.hidden = false;
  pagesProgress.value = 0;
  pagesStatus.textContent = `Preparing ${totalPages} readable pages…`;

  try {
    for (let page = 0; page < totalPages; page++) {
      const pagePhotos = photos.slice(page * pageSize, (page + 1) * pageSize);
      pagesStatus.textContent = `Rendering page ${page + 1} of ${totalPages}…`;
      const imageBlob = await renderCollageBlob(pagePhotos);
      zip.file(getPageFileName(page, totalPages), imageBlob);
      pagesProgress.value = Math.round(((page + 1) / totalPages) * 70);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    const zipBlob = await zip.generateAsync(
      { type: "blob", compression: "DEFLATE", compressionOptions: { level: 3 } },
      (metadata) => {
        pagesProgress.value = 70 + Math.round(metadata.percent * 0.3);
      }
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(zipBlob);
    link.download = `${yearFilter.value === "all" ? "photo" : yearFilter.value}-collage-pages.zip`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    pagesStatus.textContent = `Downloaded ${totalPages} readable collage pages.`;
  } catch (error) {
    pagesStatus.textContent = error.message || "Could not export the collage pages.";
  } finally {
    downloadPagesButton.disabled = false;
    pagesProgress.hidden = true;
  }
});

async function renderCollageBlob(items, onProgress) {
  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = 2400;
  exportCanvas.height = 1800;
  const context = exportCanvas.getContext("2d");
  context.fillStyle = canvasColor.value;
  context.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

  const gap = Number(spacingInput.value) * 3;
  const rects = getExportRects(layout, items);
  for (let index = 0; index < items.length; index++) {
    const rect = rects[index];
    const image = new Image();
    image.src = items[index].src;
    await image.decode();
    if (layout === "scrapbook") {
      drawScrapbookCard(context, image, rect, index, gap, items[index], items.length);
    } else {
      drawCover(context, image, rect.x + gap / 2, rect.y + gap / 2, rect.w - gap, rect.h - gap);
    }
    if (onProgress && (index % 6 === 5 || index === items.length - 1)) {
      onProgress(index + 1, items.length);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  return new Promise((resolve, reject) => {
    exportCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The browser could not encode the collage image."));
    }, "image/png");
  });
}

function getPageFileName(page, totalPages = Math.max(1, Math.ceil(photos.length / getPageSize()))) {
  return `collage-page-${String(page + 1).padStart(2, "0")}-of-${String(totalPages).padStart(2, "0")}.png`;
}

const videoDialog = document.getElementById("videoDialog");
const videoStatus = document.getElementById("videoStatus");
const videoProgress = document.getElementById("videoProgress");
const generateVideoButton = document.getElementById("generateVideoButton");
const cancelVideoButton = document.getElementById("cancelVideoButton");

document.getElementById("openVideoButton").addEventListener("click", () => {
  videoStatus.textContent = "";
  videoProgress.hidden = true;
  videoProgress.value = 0;
  videoDialog.showModal();
});
videoDialog.addEventListener("cancel", (event) => {
  if (activeRecap) {
    event.preventDefault();
    stopOrCloseVideo();
  }
});
document.getElementById("closeVideoButton").addEventListener("click", stopOrCloseVideo);
cancelVideoButton.addEventListener("click", stopOrCloseVideo);
generateVideoButton.addEventListener("click", createRecapVideo);

function stopOrCloseVideo() {
  if (activeRecap) {
    activeRecap.cancelled = true;
    if (activeRecap.recorder && activeRecap.recorder.state !== "inactive") activeRecap.recorder.stop();
    videoStatus.textContent = "Stopping video…";
    return;
  }
  videoDialog.close();
}

function getRecapPhotos(scope) {
  if (scope === "all") return allPhotos.slice();
  if (scope === "filtered") return photos.slice();

  const year = yearFilter.value;
  if (year === "all") throw new Error("Choose a year in Timeline first.");

  if (scope === "year") {
    return allPhotos.filter((photo) => photo.date && photo.date.getFullYear() === Number(year));
  }

  const month = monthFilter.value;
  if (month === "all") throw new Error("Choose a month in Timeline first.");
  return allPhotos.filter((photo) =>
    photo.date &&
    photo.date.getFullYear() === Number(year) &&
    photo.date.getMonth() === Number(month)
  );
}

function getRecapStats(recapPhotos, scope, totalPhotoCount = recapPhotos.length) {
  const months = new Map();
  const days = new Map();
  recapPhotos.forEach(({ date }) => {
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const dayKey = `${monthKey}-${String(date.getDate()).padStart(2, "0")}`;
    const month = months.get(monthKey) || { count: 0, date, firstDate: date, lastDate: date };
    const dayStamp = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const day = days.get(dayKey) || { count: 0, date: new Date(date.getFullYear(), date.getMonth(), date.getDate()), stamp: dayStamp };
    month.count++;
    day.count++;
    if (date < month.firstDate) month.firstDate = date;
    if (date > month.lastDate) month.lastDate = date;
    months.set(monthKey, month);
    days.set(dayKey, day);
  });

  const monthEntries = [...months.values()].sort((a, b) => a.date - b.date);
  const busiestMonth = monthEntries.slice().sort((a, b) => b.count - a.count || a.date - b.date)[0];
  const busiestDay = [...days.values()].sort((a, b) => b.count - a.count || a.stamp - b.stamp)[0];
  const activeDays = [...days.values()].sort((a, b) => a.stamp - b.stamp);
  const yearCount = new Set(monthEntries.map((month) => month.date.getFullYear())).size;
  let longestStreak = { count: 0, start: null, end: null };
  let streakStart = null;
  let previousStamp = null;
  let streakCount = 0;
  activeDays.forEach((day) => {
    if (previousStamp === null || day.stamp - previousStamp !== 86400000) {
      streakStart = day.date;
      streakCount = 1;
    } else {
      streakCount++;
    }
    if (streakCount > longestStreak.count) {
      longestStreak = { count: streakCount, start: streakStart, end: day.date };
    }
    previousStamp = day.stamp;
  });

  const formatDay = (date) => date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
  const streakDates = longestStreak.count > 1
    ? `${formatDay(longestStreak.start)} – ${formatDay(longestStreak.end)}`
    : `${activeDays.length.toLocaleString()} active day${activeDays.length === 1 ? "" : "s"} in this recap`;
  const cards = !busiestMonth
    ? [
        {
          label: "YOUR PHOTO MEMORIES",
          value: `${totalPhotoCount.toLocaleString()} photos`,
          detail: "Every photo is included"
        },
        {
          label: "PHOTO DATES",
          value: "Not available",
          detail: "These memories still belong in your recap"
        },
        {
          label: "UNDATED MOMENTS",
          value: `${totalPhotoCount.toLocaleString()} photos`,
          detail: "Shown in the order they were added"
        }
      ]
    : scope === "month"
    ? [
        {
          label: "YOUR BIGGEST PHOTO DAY",
          value: formatDay(busiestDay.date),
          detail: `${busiestDay.count.toLocaleString()} photo${busiestDay.count === 1 ? "" : "s"} captured`
        },
        {
          label: "YOUR LONGEST STREAK",
          value: `${longestStreak.count} day${longestStreak.count === 1 ? "" : "s"}`,
          detail: streakDates
        },
        {
          label: "THIS MONTH IN MEMORIES",
          value: `${recapPhotos.length.toLocaleString()} photos`,
          detail: `Across ${activeDays.length.toLocaleString()} active day${activeDays.length === 1 ? "" : "s"}`
        }
      ]
    : [
        {
          label: "MOST PHOTOS IN A MONTH",
          value: busiestMonth.date.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
          detail: `${busiestMonth.count.toLocaleString()} photos in that month`
        },
        {
          label: "YOUR BIGGEST PHOTO DAY",
          value: formatDay(busiestDay.date),
          detail: `${busiestDay.count.toLocaleString()} photo${busiestDay.count === 1 ? "" : "s"} captured`
        },
        {
          label: "YOUR LONGEST STREAK",
          value: `${longestStreak.count} day${longestStreak.count === 1 ? "" : "s"}`,
          detail: streakDates
        }
      ];

  const chapters = monthEntries.map((month, index) => ({
    title: month.date.toLocaleDateString(undefined, {
      month: "long",
      year: yearCount > 1 ? "numeric" : undefined
    }),
    count: month.count,
    startDate: month.firstDate,
    endDate: month.lastDate,
    index: index + 1,
    total: monthEntries.length
  }));
  const bars = scope === "month"
    ? activeDays.map((day) => ({
        label: String(day.date.getDate()),
        count: day.count,
        highlighted: day.stamp === busiestDay.stamp
      }))
    : monthEntries.map((month) => ({
        label: month.date.toLocaleDateString(undefined, {
          month: "short",
          year: yearCount > 1 ? "2-digit" : undefined
        }),
        count: month.count,
        highlighted: month === busiestMonth
      }));

  return {
    cards,
    summary: `${totalPhotoCount.toLocaleString()} photos · ${activeDays.length.toLocaleString()} active day${activeDays.length === 1 ? "" : "s"} · ${months.size.toLocaleString()} month${months.size === 1 ? "" : "s"}${totalPhotoCount > recapPhotos.length ? ` · ${totalPhotoCount - recapPhotos.length} undated` : ""}`,
    chapters,
    bars,
    chartTitle: recapPhotos.length ? scope === "month" ? "PHOTO DAYS" : "MONTH BY MONTH" : "NO DATES ON FILE",
    busiestMonth,
    busiestMonthLabel: busiestMonth
      ? busiestMonth.date.toLocaleDateString(undefined, { month: "long", year: "numeric" })
      : "No dates available"
  };
}

async function loadRecapImage(photo) {
  if (typeof createImageBitmap === "function") {
    const response = await fetch(photo.src);
    if (!response.ok) throw new Error(`Could not load ${photo.name} for the recap.`);
    return createImageBitmap(await response.blob(), {
      resizeWidth: 720,
      resizeQuality: "medium"
    });
  }

  const image = new Image();
  image.src = photo.src;
  await image.decode();
  return image;
}

let videoEncoderLibraryPromise;

function loadVideoEncoderLibrary() {
  if (!videoEncoderLibraryPromise) {
    videoEncoderLibraryPromise = import("https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/+esm");
  }
  return videoEncoderLibraryPromise;
}

async function renderRecapAnimation(durationMs, drawFrame, fastEncoder) {
  if (!fastEncoder) return animateRecap(durationMs, drawFrame);

  const frameCount = Math.max(1, Math.ceil(durationMs * fastEncoder.frameRate / 1000));
  for (let index = 0; index < frameCount; index++) {
    if (activeRecap.cancelled) return false;
    drawFrame((index + 1) / frameCount);
    await fastEncoder.source.add(fastEncoder.timestamp, 1 / fastEncoder.frameRate);
    fastEncoder.timestamp += 1 / fastEncoder.frameRate;
  }
  return !activeRecap.cancelled;
}

async function renderRecapStill(durationMs, drawFrame, fastEncoder) {
  if (!fastEncoder) return animateRecap(durationMs, drawFrame);
  if (activeRecap.cancelled) return false;

  drawFrame(1);
  const frameDuration = durationMs / 1000;
  await fastEncoder.source.add(fastEncoder.timestamp, frameDuration);
  fastEncoder.timestamp += frameDuration;
  return !activeRecap.cancelled;
}

async function createRecapVideo() {
  const canUseWebCodecs = typeof VideoEncoder === "function" && typeof VideoFrame === "function";
  const canUseMediaRecorder = "MediaRecorder" in window && HTMLCanvasElement.prototype.captureStream;
  if (!canUseWebCodecs && !canUseMediaRecorder) {
    videoStatus.textContent = "Video recording isn’t supported by this browser.";
    return;
  }

  let stream;
  let recorder;
  let recorded;
  let output;
  let fastEncoder;
  try {
    const scope = document.getElementById("videoScope").value;
    const recapPhotos = getRecapPhotos(scope);
    if (!recapPhotos.length) throw new Error("There are no photos for that recap.");
    const datedPhotos = recapPhotos.filter((photo) =>
      photo.date instanceof Date && !Number.isNaN(photo.date.getTime())
    );
    const recapStats = getRecapStats(datedPhotos, scope, recapPhotos.length);
    recapPhotos.sort((a, b) => {
      const aHasDate = a.date instanceof Date && !Number.isNaN(a.date.getTime());
      const bHasDate = b.date instanceof Date && !Number.isNaN(b.date.getTime());
      if (aHasDate !== bHasDate) return aHasDate ? -1 : 1;
      if (!aHasDate) return a.name.localeCompare(b.name);
      const difference = a.date.getTime() - b.date.getTime();
      if (difference) return difference;
      return a.name.localeCompare(b.name);
    });

    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1280;
    const context = canvas.getContext("2d");
    activeRecap = { recorder: null, cancelled: false };
    generateVideoButton.disabled = true;
    generateVideoButton.textContent = "Preparing…";
    cancelVideoButton.textContent = "Stop";
    videoProgress.hidden = false;
    videoProgress.value = 0;

    if (canUseWebCodecs) {
      try {
        videoStatus.textContent = "Loading fast video encoder…";
        const { Output, WebMOutputFormat, BufferTarget, CanvasSource, Quality } = await loadVideoEncoderLibrary();
        if (activeRecap.cancelled) return;
        const target = new BufferTarget();
        output = new Output({ format: new WebMOutputFormat(), target });
        const source = new CanvasSource(canvas, {
          codec: "vp8",
          quality: new Quality("medium"),
          latencyMode: "realtime"
        });
        output.addVideoTrack(source);
        await output.start();
        fastEncoder = { source, target, output, timestamp: 0, frameRate: 30 };
        videoStatus.textContent = "Encoding locally…";
        generateVideoButton.textContent = "Encoding…";
      } catch (error) {
        if (output && output.state === "started") await output.cancel();
        output = null;
        if (!canUseMediaRecorder) throw error;
        videoStatus.textContent = "Fast encoder unavailable; using real-time recording.";
      }
    }

    if (!fastEncoder) {
      if (activeRecap.cancelled) return;
      stream = canvas.captureStream(30);
      const mimeType = ["video/webm;codecs=vp8", "video/webm;codecs=vp9", "video/webm"]
        .find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error("This browser can’t create a WebM video.");

      const chunks = [];
      recorder = new MediaRecorder(stream, { mimeType });
      activeRecap.recorder = recorder;
      recorded = new Promise((resolve, reject) => {
        recorder.addEventListener("dataavailable", (event) => {
          if (event.data.size) chunks.push(event.data);
        });
        recorder.addEventListener("error", (event) => reject(event.error || new Error("Video recording failed.")), { once: true });
        recorder.addEventListener("stop", () => resolve(new Blob(chunks, { type: recorder.mimeType })), { once: true });
      });
      recorder.start(500);
      videoStatus.textContent = "Recording in real time…";
      generateVideoButton.textContent = "Recording…";
    }

    const recapYear = scope === "all" || yearFilter.value === "all" ? "YOUR MEMORIES" : yearFilter.value;
    const recapMonth = document.getElementById("videoScope").value === "month"
      ? monthFilter.options[monthFilter.selectedIndex].text.toUpperCase()
      : "";
    if (!await renderRecapAnimation(1800, (progress) => drawRecapTitle(context, recapYear, recapMonth, recapPhotos.length, progress), fastEncoder)) {
      videoStatus.textContent = "Video creation stopped.";
      return;
    }
    const statsTitle = scope === "month"
      ? `${recapMonth} IN LITTLE DETAILS`
      : scope === "all" || yearFilter.value === "all"
        ? "YOUR MEMORIES IN NUMBERS"
        : `${recapYear} IN NUMBERS`;
    if (!await renderRecapAnimation(2400, (progress) => drawRecapStats(context, recapStats, statsTitle, progress), fastEncoder)) {
      videoStatus.textContent = "Video creation stopped.";
      return;
    }

    let previousMonth = "";
    let chapterIndex = 0;
    const durationMs = Number(document.getElementById("videoDuration").value) * 1000;
    for (let index = 0; index < recapPhotos.length; index++) {
      if (activeRecap.cancelled) break;
      const photo = recapPhotos[index];
      const hasDate = photo.date instanceof Date && !Number.isNaN(photo.date.getTime());
      const image = await loadRecapImage(photo);
      const monthKey = hasDate ? `${photo.date.getFullYear()}-${photo.date.getMonth()}` : "undated";
      const isNewMonth = monthKey !== previousMonth;
      try {
        if (isNewMonth && hasDate) {
          const chapter = recapStats.chapters[chapterIndex];
          await renderRecapStill(1800, (progress) =>
            drawRecapChapter(context, image, photo, chapter, index, recapPhotos.length, progress),
            fastEncoder
          );
          chapterIndex++;
        }
        await renderRecapStill(durationMs, (progress) =>
          drawRecapFrame(context, image, photo, index, recapPhotos.length, isNewMonth && hasDate, progress),
          fastEncoder
        );
      } finally {
        if (typeof image.close === "function") image.close();
      }
      previousMonth = monthKey;
      videoProgress.value = Math.round(((index + 1) / recapPhotos.length) * 100);
      videoStatus.textContent = `${fastEncoder ? "Encoding locally" : "Recording in real time"} · ${index + 1} of ${recapPhotos.length}`;
    }

    const wasCancelled = activeRecap.cancelled;
    if (!wasCancelled) {
      await renderRecapAnimation(350, (progress) => drawRecapEndCard(context, recapYear, recapStats, progress), fastEncoder);
    }
    const cancelledDuringOutro = activeRecap.cancelled;

    if (wasCancelled || cancelledDuringOutro) {
      if (output && output.state === "started") await output.cancel();
      videoStatus.textContent = "Video creation stopped.";
      return;
    }

    let videoBlob;
    if (fastEncoder) {
      fastEncoder.source.close();
      videoStatus.textContent = "Finishing video file…";
      await output.finalize();
      if (!fastEncoder.target.buffer) throw new Error("The browser could not finish the WebM video.");
      videoBlob = new Blob([fastEncoder.target.buffer], { type: output.format.mimeType });
    } else {
      if (recorder.state !== "inactive") recorder.stop();
      videoBlob = await recorded;
    }

    const year = scope === "all" ? "all-photos" : yearFilter.value === "all" ? "memories" : yearFilter.value;
    const downloadUrl = URL.createObjectURL(videoBlob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = `${year}-recap.webm`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60000);
    videoStatus.textContent = `Recap ready · ${recapPhotos.length} photos · downloaded as ${link.download}`;
  } catch (error) {
    videoStatus.textContent = error.message || "Could not create the recap video.";
  } finally {
    if (recorder && recorder.state !== "inactive") recorder.stop();
    if (stream) stream.getTracks().forEach((track) => track.stop());
    if (output && output.state === "started") await output.cancel();
    activeRecap = null;
    generateVideoButton.disabled = false;
    generateVideoButton.textContent = "Create recap";
    cancelVideoButton.textContent = "Cancel";
  }
}

function animateRecap(durationMs, drawFrame) {
  return new Promise((resolve) => {
    let startTime = null;
    function frame(timestamp) {
      if (activeRecap && activeRecap.cancelled) {
        resolve(false);
        return;
      }
      if (startTime === null) startTime = timestamp;
      const progress = Math.min(1, (timestamp - startTime) / durationMs);
      drawFrame(progress);
      if (progress === 1) resolve(true);
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

function drawRecapTitle(context, title, subtitle, total, progress) {
  const { width, height } = context.canvas;
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#34274c");
  gradient.addColorStop(0.55, "#745783");
  gradient.addColorStop(1, "#e891b7");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.globalAlpha = 0.17;
  for (let index = 0; index < 7; index++) {
    const radius = 70 + index * 36;
    context.beginPath();
    context.arc(width * 0.78, height * 0.22, radius, 0, Math.PI * 2);
    context.strokeStyle = "#fff4fb";
    context.lineWidth = 2;
    context.stroke();
  }
  context.globalAlpha = 1;

  const slide = 1 - Math.pow(1 - progress, 3);
  context.save();
  context.translate(0, (1 - slide) * 48);
  context.globalAlpha = slide;
  context.textAlign = "center";
  context.fillStyle = "#f8d7e8";
  context.font = "700 22px 'Trebuchet MS', sans-serif";
  context.fillText(subtitle ? "A LITTLE MONTHLY RECAP" : "LITTLE MOMENTS, BIG MEMORIES", width / 2, height * 0.39);
  context.fillStyle = "#fffafd";
  context.font = "900 76px 'Trebuchet MS', sans-serif";
  context.fillText(title, width / 2, height * 0.49, width - 72);
  if (subtitle) {
    context.fillStyle = "#fffafd";
    context.font = "700 42px 'Trebuchet MS', sans-serif";
    context.fillText(subtitle, width / 2, height * 0.55, width - 72);
  }
  context.fillStyle = "rgba(255,250,253,.85)";
  context.font = "600 24px 'Trebuchet MS', sans-serif";
  context.fillText(`${total.toLocaleString()} PHOTOS · IN ORDER`, width / 2, height * 0.62);
  context.restore();

  context.fillStyle = "#fffafd";
  context.font = "500 18px 'Trebuchet MS', sans-serif";
  context.textAlign = "center";
  context.fillText("YOUR PHOTO RECAP", width / 2, height - 72);
  context.textAlign = "left";
}

function drawRecapStats(context, stats, title, progress) {
  const { width, height } = context.canvas;
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#34274c");
  gradient.addColorStop(0.52, "#725783");
  gradient.addColorStop(1, "#d77eae");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.save();
  context.globalAlpha = 0.12;
  context.strokeStyle = "#fff4fb";
  context.lineWidth = 2;
  for (let index = 0; index < 5; index++) {
    context.beginPath();
    context.arc(width * 0.84, height * 0.12, 72 + index * 34, 0, Math.PI * 2);
    context.stroke();
  }
  context.restore();

  const slide = 1 - Math.pow(1 - progress, 3);
  context.textAlign = "center";
  context.fillStyle = "#f8d7e8";
  context.font = "700 19px 'Trebuchet MS', sans-serif";
  context.fillText("THE LITTLE PATTERNS THAT MADE IT YOURS", width / 2, 146);
  context.fillStyle = "#fffafd";
  context.font = "900 43px 'Trebuchet MS', sans-serif";
  context.fillText(title, width / 2, 208, width - 58);

  const cardHeight = 166;
  const cardGap = 20;
  const cardTop = 264;
  stats.cards.forEach((card, index) => {
    const cardProgress = Math.max(0, Math.min(1, (progress - index * 0.13) / 0.42));
    const cardSlide = 1 - Math.pow(1 - cardProgress, 3);
    const cardY = cardTop + index * (cardHeight + cardGap) + (1 - cardSlide) * 22;
    context.save();
    context.globalAlpha = slide * cardSlide;
    context.fillStyle = "rgba(255, 250, 253, 0.14)";
    context.strokeStyle = "rgba(255, 250, 253, 0.42)";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(42, cardY, width - 84, cardHeight, 20);
    context.fill();
    context.stroke();
    context.textAlign = "left";
    context.fillStyle = "#f8d7e8";
    context.font = "800 16px 'Trebuchet MS', sans-serif";
    context.fillText(card.label, 70, cardY + 36, width - 140);
    context.fillStyle = "#fffafd";
    context.font = "900 34px 'Trebuchet MS', sans-serif";
    context.fillText(card.value, 70, cardY + 82, width - 140);
    context.fillStyle = "rgba(255, 250, 253, 0.86)";
    context.font = "600 19px 'Trebuchet MS', sans-serif";
    context.fillText(card.detail, 70, cardY + 126, width - 140);
    context.restore();
  });

  context.fillStyle = "#f8d7e8";
  context.font = "800 16px 'Trebuchet MS', sans-serif";
  context.textAlign = "center";
  context.fillText(stats.chartTitle, width / 2, 850);
  const chartLeft = 52;
  const chartWidth = width - chartLeft * 2;
  const chartTop = 886;
  const chartHeight = 150;
  const chartBottom = chartTop + chartHeight;
  const maxCount = Math.max(...stats.bars.map((bar) => bar.count), 1);
  const slotWidth = chartWidth / stats.bars.length;
  const barWidth = Math.min(32, slotWidth * 0.58);
  const labelStep = Math.max(1, Math.ceil(stats.bars.length / 14));
  stats.bars.forEach((bar, index) => {
    const barHeight = Math.max(5, chartHeight * (bar.count / maxCount));
    const x = chartLeft + index * slotWidth + (slotWidth - barWidth) / 2;
    const y = chartBottom - barHeight;
    context.fillStyle = bar.highlighted ? "#ffd5e7" : "rgba(255,250,253,.64)";
    context.beginPath();
    context.roundRect(x, y, barWidth, barHeight, Math.min(8, barWidth / 2));
    context.fill();
    if (stats.bars.length <= 12 || bar.highlighted) {
      context.fillStyle = "#fffafd";
      context.font = "700 12px 'Trebuchet MS', sans-serif";
      context.fillText(bar.count.toLocaleString(), x + barWidth / 2, y - 8);
    }
    if (index % labelStep === 0 || index === stats.bars.length - 1) {
      context.fillStyle = "rgba(255,250,253,.85)";
      context.font = "600 10px 'Trebuchet MS', sans-serif";
      context.fillText(bar.label, x + barWidth / 2, chartBottom + 22);
    }
  });

  context.fillStyle = "rgba(255,250,253,.9)";
  context.font = "700 17px 'Trebuchet MS', sans-serif";
  context.fillText(stats.summary, width / 2, height - 66, width - 70);
  context.textAlign = "left";
}

function drawRecapChapter(context, image, photo, chapter, index, total, progress) {
  drawRecapFrame(context, image, photo, index, total, false, progress);
  const { width, height } = context.canvas;
  const slide = 1 - Math.pow(1 - progress, 3);
  const cardY = height * 0.34 + (1 - slide) * 28;
  const cardHeight = 300;
  const dateOptions = { month: "short", day: "numeric" };
  const firstDay = chapter.startDate.toLocaleDateString(undefined, dateOptions);
  const lastDay = chapter.endDate.toLocaleDateString(undefined, dateOptions);
  const dateRange = firstDay === lastDay ? firstDay : `${firstDay} — ${lastDay}`;

  context.save();
  context.globalAlpha = slide;
  context.fillStyle = "rgba(49, 35, 67, 0.88)";
  context.strokeStyle = "rgba(255, 250, 253, 0.7)";
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(48, cardY, width - 96, cardHeight, 24);
  context.fill();
  context.stroke();
  context.textAlign = "center";
  context.fillStyle = "#f8d7e8";
  context.font = "800 17px 'Trebuchet MS', sans-serif";
  context.fillText(`CHAPTER ${String(chapter.index).padStart(2, "0")} OF ${String(chapter.total).padStart(2, "0")}`, width / 2, cardY + 54);
  context.fillStyle = "#fffafd";
  context.font = "900 48px 'Trebuchet MS', sans-serif";
  context.fillText(chapter.title.toUpperCase(), width / 2, cardY + 126, width - 132);
  context.fillStyle = "#ffd5e7";
  context.font = "800 29px 'Trebuchet MS', sans-serif";
  context.fillText(`${chapter.count.toLocaleString()} PHOTO MOMENTS`, width / 2, cardY + 190);
  context.fillStyle = "rgba(255, 250, 253, 0.86)";
  context.font = "600 19px 'Trebuchet MS', sans-serif";
  context.fillText(dateRange, width / 2, cardY + 238);
  context.restore();
  context.textAlign = "left";
}

function drawRecapFrame(context, image, photo, index, total, showMonth, progress) {
  const width = context.canvas.width;
  const height = context.canvas.height;
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#34274c");
  background.addColorStop(0.55, "#292138");
  background.addColorStop(1, "#4b3557");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const shade = context.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(36, 24, 48, 0.3)");
  shade.addColorStop(0.35, "rgba(36, 24, 48, 0)");
  shade.addColorStop(1, "rgba(36, 24, 48, 0.78)");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);

  const fitScale = Math.min((width - 76) / image.width, (height - 320) / image.height);
  const photoScale = fitScale * (0.96 + progress * 0.035);
  const photoWidth = image.width * photoScale;
  const photoHeight = image.height * photoScale;
  const pan = Math.sin(progress * Math.PI) * (index % 2 ? 8 : -8);
  const photoX = (width - photoWidth) / 2 + pan;
  const photoY = (height - photoHeight) / 2;
  context.fillStyle = "rgba(255, 250, 253, 0.92)";
  context.fillRect(photoX - 10, photoY - 10, photoWidth + 20, photoHeight + 20);
  context.drawImage(image, photoX, photoY, photoWidth, photoHeight);

  if (showMonth) {
    const monthTitle = photo.date.toLocaleDateString(undefined, { month: "long", year: "numeric" }).toUpperCase();
    context.font = "800 20px 'Trebuchet MS', sans-serif";
    const pillWidth = context.measureText(monthTitle).width + 42;
    context.fillStyle = "rgba(255, 249, 253, 0.9)";
    context.beginPath();
    context.roundRect(38, 62, pillWidth, 48, 24);
    context.fill();
    context.fillStyle = "#72547f";
    context.fillText(monthTitle, 59, 93);
  }

  const timestamp = photo.date instanceof Date && !Number.isNaN(photo.date.getTime())
    ? formatPhotoDate(photo.date)
    : "DATE NOT AVAILABLE";
  const rise = (1 - Math.min(1, progress * 1.8)) * 36;
  context.fillStyle = "#fff8fc";
  context.font = "800 32px 'Trebuchet MS', sans-serif";
  context.fillText(timestamp, 42, height - 136 + rise, width - 90);
  context.font = "600 19px 'Trebuchet MS', sans-serif";
  context.fillStyle = "rgba(255,248,252,.85)";
  context.fillText(`PHOTO ${String(index + 1).padStart(3, "0")}  ·  ${total.toLocaleString()} MOMENTS`, 44, height - 94 + rise, width - 90);

  context.fillStyle = "rgba(255,248,252,.75)";
  context.beginPath();
  context.arc(width - 48, height * 0.48, 22, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#be6f9d";
  context.font = "700 22px sans-serif";
  context.textAlign = "center";
  context.fillText("✦", width - 48, height * 0.48 + 8);
  context.textAlign = "left";

  context.fillStyle = "rgba(255,255,255,.55)";
  context.fillRect(0, height - 18, width, 4);
  context.fillStyle = "#f6a4c7";
  context.fillRect(0, height - 18, width * ((index + 1) / total), 4);
}

function drawRecapEndCard(context, title, stats, progress) {
  const { width, height } = context.canvas;
  const gradient = context.createLinearGradient(width, 0, 0, height);
  gradient.addColorStop(0, "#e891b7");
  gradient.addColorStop(0.48, "#8d69a6");
  gradient.addColorStop(1, "#34274c");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  const scale = 0.92 + progress * 0.08;
  context.save();
  context.translate(width / 2, height / 2);
  context.scale(scale, scale);
  context.textAlign = "center";
  context.fillStyle = "#f8d7e8";
  context.font = "700 22px 'Trebuchet MS', sans-serif";
  context.fillText(title === "YOUR MEMORIES" ? "SO MANY LITTLE MOMENTS" : "ONE YEAR, SO MANY FRAMES", 0, -150);
  context.fillStyle = "#fffafd";
  context.font = "900 74px 'Trebuchet MS', sans-serif";
  context.fillText(title, 0, -58, width - 80);
  context.fillStyle = "#fffafd";
  context.font = "600 23px 'Trebuchet MS', sans-serif";
  context.fillText(stats.summary, 0, 2, width - 70);
  context.fillStyle = "#f8d7e8";
  context.font = "800 16px 'Trebuchet MS', sans-serif";
  context.fillText(stats.cards[0].label, 0, 100, width - 70);
  context.fillStyle = "#fffafd";
  context.font = "900 37px 'Trebuchet MS', sans-serif";
  context.fillText(stats.cards[0].value, 0, 154, width - 70);
  context.fillStyle = "rgba(255,250,253,.88)";
  context.font = "600 20px 'Trebuchet MS', sans-serif";
  context.fillText(stats.cards[0].detail, 0, 194, width - 70);
  context.fillStyle = "#ffd5e7";
  context.font = "700 20px 'Trebuchet MS', sans-serif";
  context.fillText("Keep these little moments close ✦", 0, 286, width - 70);
  context.restore();
  context.textAlign = "left";
}

function getExportRects(layoutName, items) {
  const width = 2400;
  const height = 1800;
  const count = items.length;
  const gridRects = () => {
    const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
    const rows = Math.max(1, Math.ceil(count / columns));
    return Array.from({ length: count }, (_, index) => ({
      x: (index % columns) * width / columns,
      y: Math.floor(index / columns) * height / rows,
      w: width / columns,
      h: height / rows
    }));
  };
  if (layoutName === "scrapbook" || layoutName === "grid" || (layoutName === "large" && count > 3) || (layoutName === "featured" && count > 4)) {
    return gridRects().slice(0, count);
  }
  if (layoutName === "columns") {
    return Array.from({ length: count }, (_, index) => ({
      x: index * width / count, y: 0, w: width / count, h: height
    }));
  }
  if (layoutName === "rows") {
    return Array.from({ length: count }, (_, index) => ({
      x: 0, y: index * height / count, w: width, h: height / count
    }));
  }
  if (layoutName === "large" && count === 3) return [
    {x:0,y:0,w:width*0.62,h:height},
    {x:width*0.62,y:0,w:width*0.38,h:height/2},
    {x:width*0.62,y:height/2,w:width*0.38,h:height/2}
  ];
  if (layoutName === "featured" && count === 4) return [
    {x:0,y:0,w:width*0.58,h:height},
    {x:width*0.58,y:0,w:width*0.21,h:height/2},
    {x:width*0.79,y:0,w:width*0.21,h:height/2},
    {x:width*0.58,y:height/2,w:width*0.42,h:height/2}
  ];
  return gridRects().slice(0, count);
}

function drawCover(context, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (image.width - sourceWidth) / 2;
  const sourceY = (image.height - sourceHeight) / 2;
  context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
}

function drawScrapbookCard(context, image, rect, index, gap, photo, pagePhotoCount) {
  const dense = pagePhotoCount > 36;
  const inset = dense ? 5 : 14;
  const captionHeight = dense ? 0 : 42;
  const card = {
    x: rect.x + gap / 2 + 3,
    y: rect.y + gap / 2 + 3,
    w: rect.w - gap - 6,
    h: rect.h - gap - 6
  };
  const angle = dense ? ((index % 3) - 1) * 0.006 : [-0.025, 0.018, 0.012, -0.016, 0.022][index % 5];

  context.save();
  context.translate(card.x + card.w / 2, card.y + card.h / 2);
  context.rotate(angle);
  context.translate(-card.w / 2, -card.h / 2);
  context.fillStyle = "#fffdfd";
  context.shadowColor = "rgba(70, 47, 84, 0.2)";
  context.shadowBlur = dense ? 3 : 12;
  context.shadowOffsetY = dense ? 1 : 5;
  context.fillRect(0, 0, card.w, card.h);
  context.shadowColor = "transparent";
  drawCover(
    context,
    image,
    inset,
    inset,
    Math.max(1, card.w - inset * 2),
    Math.max(1, card.h - inset * 2 - captionHeight)
  );
  if (!dense && card.h > 60) {
    context.fillStyle = "#66556f";
    context.font = `${Math.max(14, Math.min(24, card.w / 12))}px "Trebuchet MS", sans-serif`;
    context.fillText(
      photo.date ? formatPhotoDate(photo.date) : `memory ${String(index + 1).padStart(2, "0")}`,
      inset,
      card.h - 12,
      card.w - inset * 2
    );
    context.fillStyle = "#e785ad";
    context.font = `${Math.max(14, Math.min(22, card.w / 10))}px sans-serif`;
    context.fillText("✦", card.w - inset - 18, card.h - 11);
  }
  context.restore();
}

saveHistory();
render();
