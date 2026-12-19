import { removeBackground } from "@imgly/background-removal";

const DPI = 300;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function setupBulkFeature({ loadImage, pxFromMm, addDpiMetadata, getSettings, openCrop }) {
  const input = document.querySelector("#bulkPhotoInput");
  const dropZone = document.querySelector("#bulkDropZone");
  const gallery = document.querySelector("#bulkGallery");
  const status = document.querySelector("#bulkStatus");
  const processButton = document.querySelector("#bulkProcessBtn");
  const generateButton = document.querySelector("#bulkGenerateBtn");
  const clearButton = document.querySelector("#bulkClearBtn");
  const gapInput = document.querySelector("#bulkGapInput");
  const marginInput = document.querySelector("#bulkMarginInput");
  const photoSizeSelect = document.querySelector("#bulkPhotoSize");
  const customSize = document.querySelector("#bulkCustomSize");
  const customSizeInputs = [
    document.querySelector("#bulkCustomWidth"),
    document.querySelector("#bulkCustomHeight"),
  ];
  const pagesSection = document.querySelector("#bulkPages");
  const outputEmpty = document.querySelector("#bulkOutputEmpty");
  const pageGrid = document.querySelector("#bulkPageGrid");
  const pageSummary = document.querySelector("#bulkPageSummary");
  const printButton = document.querySelector("#bulkPrintBtn");
  const downloadButton = document.querySelector("#bulkDownloadBtn");

  const photos = [];
  let pages = [];
  let nextId = 1;
  let isProcessing = false;
  let isGenerating = false;

  function setStatus(message, kind = "info") {
    status.textContent = message;
    status.classList.toggle("is-error", kind === "error");
    status.classList.toggle("is-success", kind === "success");
  }

  function drawCover(context, image, width, height, zoom = 1, x = 0, y = 0) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * zoom;
    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;
    context.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
  }

  function invalidateSheets() {
    pages.forEach((page) => URL.revokeObjectURL(page.previewUrl));
    pages = [];
    pageGrid.replaceChildren();
    pagesSection.hidden = true;
    outputEmpty.hidden = false;
    printButton.disabled = true;
    downloadButton.disabled = true;
  }

  function updateButtons() {
    const readyPhotos = photos.filter((photo) => photo.original);
    const canProcess = readyPhotos.some((photo) => !photo.foreground);
    processButton.disabled = !canProcess || isProcessing || isGenerating;
    generateButton.disabled = readyPhotos.length === 0 || isProcessing || isGenerating;
    clearButton.disabled = photos.length === 0 || isProcessing || isGenerating;
    input.disabled = isProcessing || isGenerating;
    document.querySelector("#bulkBrowseBtn").disabled = isProcessing || isGenerating;
    document.querySelector("#bulkPicturePickerBtn").disabled = isProcessing || isGenerating;
    gapInput.disabled = isGenerating;
    marginInput.disabled = isGenerating;
    photoSizeSelect.disabled = isGenerating;
    customSizeInputs.forEach((inputElement) => { inputElement.disabled = isGenerating; });
    photos.forEach((photo) => {
      const card = gallery.querySelector(`[data-photo-id="${photo.id}"]`);
      if (!card) return;
      card.querySelector(".bulk-copies").disabled = isGenerating;
      card.querySelector(".bulk-remove").disabled = isGenerating;
      card.querySelector(".bulk-crop").disabled = isProcessing || isGenerating;
    });
  }

  function makeThumbnail(image) {
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 150;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not create photo thumbnails.");
    context.fillStyle = "#f5f7fa";
    context.fillRect(0, 0, canvas.width, canvas.height);
    drawCover(context, image, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  }

  function renderGallery() {
    gallery.replaceChildren();
    photos.forEach((photo, index) => {
      const card = document.createElement("article");
      card.className = "bulk-photo-card";
      card.dataset.photoId = String(photo.id);

      const thumbnail = document.createElement("img");
      thumbnail.className = "bulk-thumbnail";
      thumbnail.src = photo.thumbnail;
      thumbnail.alt = `Photo ${index + 1} thumbnail`;

      const details = document.createElement("div");
      details.className = "bulk-photo-details";
      const name = document.createElement("strong");
      name.className = "bulk-photo-name";
      name.textContent = photo.file.name;
      name.title = photo.file.name;
      const state = document.createElement("span");
      state.className = `bulk-photo-state${photo.status === "error" ? " is-error" : ""}${photo.status === "done" ? " is-success" : ""}`;
      state.dataset.photoStatus = "";
      state.textContent = photo.message;

      const settings = document.createElement("div");
      settings.className = "bulk-photo-settings";
      const copiesLabel = document.createElement("label");
      copiesLabel.textContent = "Copies";
      const copies = document.createElement("input");
      copies.className = "bulk-copies";
      copies.type = "number";
      copies.min = "1";
      copies.max = "100";
      copies.step = "1";
      copies.value = String(photo.copies);
      copies.setAttribute("aria-label", `Number of copies for ${photo.file.name}`);
      copies.addEventListener("change", () => {
        const value = Number(copies.value);
        if (!Number.isInteger(value) || value < 1 || value > 100) {
          copies.value = String(photo.copies);
          setStatus("Each photo must have between 1 and 100 copies.", "error");
          return;
        }
        photo.copies = value;
        invalidateSheets();
        setStatus("Copy count updated. Generate the pages again to apply it.");
      });

      const crop = document.createElement("button");
      crop.className = "outline-button bulk-crop";
      crop.type = "button";
      crop.textContent = "Adjust";
      crop.setAttribute("aria-label", `Adjust framing for ${photo.file.name}`);
      crop.addEventListener("click", () => {
        const size = getSettings().size;
        openCrop(photo.original, size.width / size.height, async (blob) => {
          const cropped = await loadImage(blob);
          photo.original = cropped;
          photo.foreground = null;
          photo.status = "ready";
          photo.thumbnail = makeThumbnail(cropped);
          photo.file = new File([blob], photo.file.name, { type: "image/png" });
          invalidateSheets();
          renderGallery();
          setStatus(`${photo.file.name} adjusted. This change applies only to this photo.`, "success");
        });
      });

      const remove = document.createElement("button");
      remove.className = "bulk-remove";
      remove.type = "button";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${photo.file.name}`);
      remove.addEventListener("click", () => {
        if (isGenerating) return;
        const photoIndex = photos.indexOf(photo);
        if (photoIndex < 0) return;
        photos.splice(photoIndex, 1);
        invalidateSheets();
        renderGallery();
        updateButtons();
        setStatus("Photo removed.");
      });

      copiesLabel.append(copies);
      settings.append(copiesLabel, crop, remove);
      details.append(name, state, settings);
      card.append(thumbnail, details);
      gallery.append(card);
    });
    updateButtons();
  }

  function updatePhotoStatus(photo, message, kind = "info") {
    photo.message = message;
    const card = gallery.querySelector(`[data-photo-id="${photo.id}"]`);
    const state = card && card.querySelector("[data-photo-status]");
    if (state) {
      state.textContent = message;
      state.classList.toggle("is-error", kind === "error");
      state.classList.toggle("is-success", kind === "success");
    }
  }

  async function addFiles(files) {
    if (isGenerating || isProcessing) return;
    const selected = Array.from(files);
    if (selected.length === 0) return;
    let added = 0;
    const errors = [];
    for (const file of selected) {
      const extension = file.name.split(".").pop().toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(extension) || (file.type && !ALLOWED_TYPES.has(file.type))) {
        errors.push(`${file.name}: unsupported format`);
        continue;
      }
      if (file.size === 0 || file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: file must be between 1 byte and 20 MB`);
        continue;
      }
      try {
        const original = await loadImage(file);
        photos.push({
          id: nextId++,
          file,
          original,
          foreground: null,
          thumbnail: makeThumbnail(original),
          copies: 1,
          status: "ready",
          message: "Ready · original background",
        });
        added += 1;
      } catch (error) {
        errors.push(`${file.name}: ${error.message}`);
      }
    }
    input.value = "";
    invalidateSheets();
    renderGallery();
    if (errors.length) {
      setStatus(`${added} photo${added === 1 ? "" : "s"} added. ${errors.join("; ")}`, "error");
    } else {
      setStatus(`${added} photo${added === 1 ? "" : "s"} added. Set copy counts or remove backgrounds.`, "success");
    }
  }

  async function processPhoto(photo) {
    if (!photo.original || photo.foreground || isProcessing || isGenerating || !photos.includes(photo)) return;
    isProcessing = true;
    updateButtons();
    updatePhotoStatus(photo, "Loading AI model…");
    setStatus(`Removing background from ${photo.file.name}. Processing is sequential to keep large batches responsive.`);
    try {
      const result = await removeBackground(photo.file, {
        model: "isnet",
        output: { format: "image/png" },
        progress: (key, current, total) => {
          if (!photos.includes(photo)) return;
          if (total > 0) {
            updatePhotoStatus(photo, `Loading AI resources · ${Math.min(100, Math.round((current / total) * 100))}%`);
          } else if (key) {
            updatePhotoStatus(photo, `Preparing ${key}…`);
          }
        },
      });
      const foreground = await loadImage(result);
      if (!photos.includes(photo)) return;
      photo.foreground = foreground;
      photo.status = "done";
      updatePhotoStatus(photo, "Background removed", "success");
      invalidateSheets();
      setStatus(`Background removed for ${photo.file.name}.`, "success");
    } catch (error) {
      if (!photos.includes(photo)) return;
      photo.status = "error";
      const detail = error instanceof Error ? error.message : "The AI service could not process this image.";
      updatePhotoStatus(photo, `Failed · ${detail}`, "error");
      setStatus(`Could not remove the background from ${photo.file.name}: ${detail}`, "error");
    } finally {
      isProcessing = false;
      updateButtons();
    }
  }

  async function processAll() {
    if (isProcessing || isGenerating) return;
    const pending = photos.filter((photo) => photo.original && !photo.foreground);
    if (pending.length === 0) return;
    isProcessing = true;
    updateButtons();
    let completed = 0;
    for (const photo of pending) {
      if (!photos.includes(photo)) continue;
      isProcessing = false;
      await processPhoto(photo);
      isProcessing = true;
      completed += 1;
      setStatus(`Processed ${completed} of ${pending.length} photos. Failed images can be retried individually.`);
    }
    isProcessing = false;
    updateButtons();
    const failures = pending.filter((photo) => photo.status === "error").length;
    setStatus(failures
      ? `Background removal finished with ${failures} failure${failures === 1 ? "" : "s"}. Retry them individually or generate sheets.`
      : `Background removal complete for ${pending.length} photos.`,
    failures ? "error" : "success");
  }

  function getLayout() {
    const settings = getSettings();
    const gapMm = Number(gapInput.value);
    const marginMm = Number(marginInput.value);
    if (!Number.isFinite(gapMm) || gapMm < 0 || gapMm > 20) {
      throw new Error("Photo spacing must be between 0 and 20 mm.");
    }
    if (!Number.isFinite(marginMm) || marginMm < 0 || marginMm > 30) {
      throw new Error("Page margins must be between 0 and 30 mm.");
    }
    const photoWidth = pxFromMm(settings.size.width);
    const photoHeight = pxFromMm(settings.size.height);
    const gap = pxFromMm(gapMm);
    const margin = pxFromMm(marginMm);
    const sheetWidth = pxFromMm(210);
    const sheetHeight = pxFromMm(297);
    const columns = Math.floor((sheetWidth - margin * 2 + gap) / (photoWidth + gap));
    const rows = Math.floor((sheetHeight - margin * 2 + gap) / (photoHeight + gap));
    const capacity = columns * rows;
    if (capacity < 1) throw new Error("The selected photo size and margins leave no room on an A4 page.");
    const totalCopies = photos.reduce((total, photo) => total + (photo.original ? photo.copies : 0), 0);
    if (totalCopies < 1) throw new Error("Upload at least one valid photo before generating pages.");
    return { settings, gap, margin, photoWidth, photoHeight, sheetWidth, sheetHeight, columns, rows, capacity, totalCopies };
  }

  function nextCopy(cursor) {
    while (cursor.photoIndex < photos.length) {
      const photo = photos[cursor.photoIndex];
      if (!photo.original || cursor.copyIndex >= photo.copies) {
        cursor.photoIndex += 1;
        cursor.copyIndex = 0;
        continue;
      }
      cursor.copyIndex += 1;
      return photo;
    }
    return null;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("An A4 page PNG could not be created.")), "image/png");
    });
  }

  function getPagePlacements(layout, cursor, pageIndex) {
    const placements = [];
    const count = Math.min(layout.capacity, layout.totalCopies - pageIndex * layout.capacity);
    const startY = layout.margin;

    for (let index = 0; index < count; index += 1) {
      const photo = nextCopy(cursor);
      if (!photo) throw new Error("The photo list changed while the pages were being generated.");
      const row = Math.floor(index / layout.columns);
      const column = index % layout.columns;
      const photosInRow = Math.min(layout.columns, count - row * layout.columns);
      const rowWidth = photosInRow * layout.photoWidth + (photosInRow - 1) * layout.gap;
      const startX = Math.max(layout.margin, Math.round((layout.sheetWidth - rowWidth) / 2));
      placements.push({
        photo,
        x: startX + column * (layout.photoWidth + layout.gap),
        y: startY + row * (layout.photoHeight + layout.gap),
        width: layout.photoWidth,
        height: layout.photoHeight,
        zoom: 1,
      });
    }
    return placements;
  }

  function drawPage(context, layout, placements, selectedPlacement = null) {
    const scaleX = context.canvas.width / layout.sheetWidth;
    const scaleY = context.canvas.height / layout.sheetHeight;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    context.scale(scaleX, scaleY);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, layout.sheetWidth, layout.sheetHeight);

    for (const placement of placements) {
      const { photo, x, y, width, height } = placement;
      const subject = photo.foreground || photo.original;
      context.save();
      context.beginPath();
      context.rect(x, y, width, height);
      context.clip();
      if (!layout.settings.background) {
        context.fillStyle = layout.settings.backgroundColor;
        context.fillRect(x, y, width, height);
      }
      if (layout.settings.background) {
        drawCover(context, layout.settings.background, width, height, 1, x, y);
      }
      drawCover(context, subject, width, height, placement.zoom, x, y);
      context.restore();
    }

    if (selectedPlacement) {
      context.strokeStyle = "#6750d8";
      context.lineWidth = Math.max(2 / scaleX, 2 / scaleY);
      context.strokeRect(selectedPlacement.x, selectedPlacement.y, selectedPlacement.width, selectedPlacement.height);
    }
  }

  function renderPage(layout, placements) {
    const canvas = document.createElement("canvas");
    canvas.width = layout.sheetWidth;
    canvas.height = layout.sheetHeight;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Your browser could not create an A4 page.");
    drawPage(context, layout, placements);
    return canvas;
  }

  async function saveAdjustedPage(page) {
    const renderVersion = (page.renderVersion || 0) + 1;
    page.renderVersion = renderVersion;
    const canvas = renderPage(page.layout, page.placements);
    try {
      const png = await canvasToBlob(canvas);
      const printBlob = await addDpiMetadata(png, DPI);
      if (page.renderVersion !== renderVersion || !pages.includes(page)) return;
      const previousPreviewUrl = page.previewUrl;
      page.blob = printBlob;
      page.previewUrl = URL.createObjectURL(printBlob);
      URL.revokeObjectURL(previousPreviewUrl);
      setStatus(`A4 page ${pages.indexOf(page) + 1} updated and ready to print.`, "success");
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  function renderPageEditor(page, pageIndex) {
    const card = document.createElement("article");
    card.className = "bulk-page-card";

    const canvas = document.createElement("canvas");
    canvas.className = "bulk-page-editor";
    canvas.width = 700;
    canvas.height = Math.round(canvas.width * page.layout.sheetHeight / page.layout.sheetWidth);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `Editable A4 sheet, page ${pageIndex + 1} of ${pages.length}. Drag photos to reposition.`);
    canvas.tabIndex = 0;

    const title = document.createElement("strong");
    title.textContent = `Page ${pageIndex + 1} of ${pages.length}`;
    const info = document.createElement("span");
    info.textContent = `${page.count} photos · A4 · 300 DPI`;
    const selectedName = document.createElement("span");
    selectedName.className = "bulk-page-selected";
    const zoomLabel = document.createElement("label");
    zoomLabel.className = "bulk-page-zoom";
    const zoomText = document.createElement("span");
    zoomText.textContent = "Zoom";
    const zoom = document.createElement("input");
    zoom.type = "range";
    zoom.min = "100";
    zoom.max = "250";
    zoom.step = "5";
    zoom.setAttribute("aria-label", `Selected photo zoom on page ${pageIndex + 1}`);
    const zoomValue = document.createElement("output");
    zoomLabel.append(zoomText, zoom, zoomValue);

    const downloadPageButton = document.createElement("button");
    downloadPageButton.type = "button";
    downloadPageButton.className = "outline-button bulk-page-download";
    downloadPageButton.textContent = "Download";
    downloadPageButton.addEventListener("click", () => downloadPage(pageIndex));

    let selectedPlacement = page.placements[0] || null;
    let drag = null;
    let saveTimer = null;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not create an A4 preview.");

    function drawEditor() {
      drawPage(context, page.layout, page.placements, selectedPlacement);
    }

    function syncZoomControl() {
      zoom.disabled = !selectedPlacement;
      selectedName.textContent = selectedPlacement
        ? `Selected: ${selectedPlacement.photo.file.name}`
        : "Select a photo on the sheet";
      zoom.value = String(Math.round((selectedPlacement?.zoom || 1) * 100));
      zoomValue.textContent = `${zoom.value}%`;
    }

    function pointFromEvent(event) {
      const bounds = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - bounds.left) / bounds.width) * page.layout.sheetWidth,
        y: ((event.clientY - bounds.top) / bounds.height) * page.layout.sheetHeight,
      };
    }

    function hitTest(point) {
      for (let index = page.placements.length - 1; index >= 0; index -= 1) {
        const placement = page.placements[index];
        if (point.x >= placement.x && point.x <= placement.x + placement.width
          && point.y >= placement.y && point.y <= placement.y + placement.height) return placement;
      }
      return null;
    }

    function queuePageSave() {
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        saveAdjustedPage(page).catch((error) => {
          setStatus(`Could not save the A4 adjustment: ${error instanceof Error ? error.message : "Unknown error."}`, "error");
        });
      }, 300);
    }

    function selectPlacement(placement) {
      selectedPlacement = placement;
      syncZoomControl();
      drawEditor();
    }

    canvas.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const point = pointFromEvent(event);
      const placement = hitTest(point);
      selectPlacement(placement);
      if (!placement) return;
      drag = {
        pointerId: event.pointerId,
        placement,
        offsetX: point.x - placement.x,
        offsetY: point.y - placement.y,
      };
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add("is-dragging");
      event.preventDefault();
    });

    canvas.addEventListener("pointermove", (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      const point = pointFromEvent(event);
      drag.placement.x = Math.max(0, Math.min(page.layout.sheetWidth - drag.placement.width, point.x - drag.offsetX));
      drag.placement.y = Math.max(0, Math.min(page.layout.sheetHeight - drag.placement.height, point.y - drag.offsetY));
      drawEditor();
    });

    function finishPageDrag(event) {
      if (!drag || drag.pointerId !== event.pointerId) return;
      drag = null;
      canvas.classList.remove("is-dragging");
      queuePageSave();
    }
    canvas.addEventListener("pointerup", finishPageDrag);
    canvas.addEventListener("pointercancel", finishPageDrag);
    canvas.addEventListener("lostpointercapture", finishPageDrag);

    canvas.addEventListener("wheel", (event) => {
      const placement = hitTest(pointFromEvent(event));
      if (!placement) return;
      event.preventDefault();
      selectPlacement(placement);
      placement.zoom = Math.max(1, Math.min(2.5, placement.zoom + (event.deltaY < 0 ? 0.05 : -0.05)));
      syncZoomControl();
      drawEditor();
      queuePageSave();
    }, { passive: false });

    zoom.addEventListener("input", () => {
      if (!selectedPlacement) return;
      selectedPlacement.zoom = Number(zoom.value) / 100;
      zoomValue.textContent = `${zoom.value}%`;
      drawEditor();
      queuePageSave();
    });

    syncZoomControl();
    drawEditor();
    card.append(canvas, title, info, selectedName, zoomLabel, downloadPageButton);
    return card;
  }

  function renderPages() {
    pageGrid.replaceChildren();
    pages.forEach((page, index) => {
      pageGrid.append(renderPageEditor(page, index));
    });
    pageSummary.textContent = `${pages.length} A4 page${pages.length === 1 ? "" : "s"} · ${pages.reduce((total, page) => total + page.count, 0)} photos`;
    pagesSection.hidden = false;
    outputEmpty.hidden = true;
    printButton.disabled = false;
    downloadButton.disabled = false;
  }

  function downloadPage(index) {
    const page = pages[index];
    if (!page) return;
    const link = document.createElement("a");
    link.href = page.previewUrl;
    link.download = `bajigar-passport-sheet-page-${index + 1}.png`;
    document.body.append(link);
    link.click();
    link.remove();
  }

  function downloadAllPages() {
    if (!pages.length) return;
    pages.forEach((_, index) => {
      window.setTimeout(() => downloadPage(index), index * 250);
    });
    setStatus(`Downloading ${pages.length} A4 page${pages.length === 1 ? "" : "s"}…`, "success");
  }

  async function generatePages() {
    if (isProcessing || isGenerating) return;
    let layout;
    try {
      layout = getLayout();
    } catch (error) {
      setStatus(error.message, "error");
      return;
    }
    invalidateSheets();
    isGenerating = true;
    updateButtons();
    setStatus(`Generating ${Math.ceil(layout.totalCopies / layout.capacity)} print-ready A4 page${Math.ceil(layout.totalCopies / layout.capacity) === 1 ? "" : "s"}…`);
    const pageCount = Math.ceil(layout.totalCopies / layout.capacity);
    const cursor = { photoIndex: 0, copyIndex: 0 };
    try {
      for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        const count = Math.min(layout.capacity, layout.totalCopies - pageIndex * layout.capacity);
        const placements = getPagePlacements(layout, cursor, pageIndex);
        const canvas = renderPage(layout, placements);
        const png = await canvasToBlob(canvas);
        const printBlob = await addDpiMetadata(png, DPI);
        const previewUrl = URL.createObjectURL(printBlob);
        pages.push({ blob: printBlob, previewUrl, count, layout, placements });
        canvas.width = 0;
        canvas.height = 0;
        setStatus(`Generated page ${pageIndex + 1} of ${pageCount}…`);
      }
      renderPages();
      setStatus(`Generated ${pages.length} A4 page${pages.length === 1 ? "" : "s"} at 300 DPI.`, "success");
    } catch (error) {
      invalidateSheets();
      setStatus(`Page generation failed: ${error instanceof Error ? error.message : "Unknown error."}`, "error");
    } finally {
      isGenerating = false;
      updateButtons();
    }
  }

  function printAllPages() {
    if (!pages.length) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setStatus("Allow pop-ups to print the generated A4 pages.", "error");
      return;
    }
    const urls = pages.map((page) => URL.createObjectURL(page.blob));
    printWindow.onload = () => {
      printWindow.onafterprint = () => {
        urls.forEach((url) => URL.revokeObjectURL(url));
        printWindow.close();
      };
      printWindow.focus();
      printWindow.print();
    };
    const images = urls.map((url, index) => `<img src="${url}" alt="A4 passport photo sheet page ${index + 1}">`).join("");
    printWindow.document.write(`<!doctype html><html><head><title>BAJIGAR Editor · Bulk A4 photo sheets</title><style>@page{size:A4 portrait;margin:0}html,body{margin:0}img{display:block;width:210mm;height:297mm;page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style></head><body>${images}</body></html>`);
    printWindow.document.close();
    setStatus(`Print dialog opened for ${pages.length} A4 page${pages.length === 1 ? "" : "s"}.`, "success");
  }

  document.querySelector("#bulkPicturePickerBtn").addEventListener("click", () => input.click());
  document.querySelector("#bulkBrowseBtn").addEventListener("click", () => input.click());
  input.addEventListener("change", (event) => addFiles(event.target.files));
  dropZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    if (!isProcessing && !isGenerating) dropZone.classList.add("is-dragging");
  });
  dropZone.addEventListener("dragleave", (event) => {
    if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("is-dragging");
  });
  dropZone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropZone.classList.remove("is-dragging");
    addFiles(event.dataTransfer.files);
  });
  processButton.addEventListener("click", processAll);
  generateButton.addEventListener("click", generatePages);
  clearButton.addEventListener("click", () => {
    if (isProcessing || isGenerating) return;
    photos.splice(0, photos.length);
    invalidateSheets();
    renderGallery();
    setStatus("All uploaded photos were cleared.");
  });
  printButton.addEventListener("click", printAllPages);
  downloadButton.addEventListener("click", downloadAllPages);
  [gapInput, marginInput].forEach((inputElement) => {
    inputElement.addEventListener("change", () => {
      invalidateSheets();
      setStatus("Page layout updated. Generate the sheets again to apply your spacing and margins.");
    });
  });
  photoSizeSelect.addEventListener("change", () => {
    customSize.hidden = photoSizeSelect.value !== "custom";
    invalidateSheets();
    setStatus("Photo size updated. Generate the A4 sheets again to apply it.");
  });
  customSizeInputs.forEach((inputElement) => {
    inputElement.addEventListener("input", invalidateSheets);
  });

  updateButtons();
  return {
    invalidateSheets,
    addFiles,
    processAll,
    generatePages,
  };
}
