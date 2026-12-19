import "./frame-studio.css";

const DESIGN_WIDTH = 800;
const DESIGN_HEIGHT = 1000;
const FRAME_WIDTH = 800;
const FRAME_HEIGHT = 1131;
const EXPORT_WIDTH = 2480;
const EXPORT_HEIGHT = 3508;
const PHOTO_AREA = { x: 92, y: 104, width: 616, height: 923 };
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const FAVORITES_KEY = "bajigar-frame-studio-favorites";
const PAGE_SIZE = 12;

const FRAME_GROUPS = [
  {
    category: "Nature & Flowers",
    theme: "floral",
    names: ["Botanical Bloom", "Wildflower Meadow", "Rose Garden", "Sage Leaves", "Cherry Blossom", "Lavender Wreath", "Daisy Border", "Tropical Fern"],
    colors: ["#668a61", "#c27b75", "#b58b45", "#76947b", "#d18b99", "#8776a2", "#d7a64b", "#438b79"],
  },
  {
    category: "Love & Romantic",
    theme: "love",
    names: ["Sweetheart", "Rose Gold Hearts", "Forever Us", "Blush Romance", "Heartfelt Notes", "Cupid's Garden"],
    colors: ["#cb5e79", "#b47b65", "#b94360", "#d68b9c", "#9d4968", "#db7180"],
  },
  {
    category: "Wedding",
    theme: "wedding",
    names: ["Golden Vows", "Pearl Elegance", "Garden Ceremony", "Classic Lace", "Ivory Arch", "Ever After"],
    colors: ["#c2a15c", "#c9b991", "#9d9b73", "#b18f63", "#d0b482", "#b69554"],
  },
  {
    category: "Birthday",
    theme: "birthday",
    names: ["Confetti Pop", "Birthday Balloons", "Cake & Candles", "Party Streamers", "Color Burst"],
    colors: ["#ed6f82", "#5a9bd1", "#e7a547", "#8d76c8", "#37a995"],
  },
  {
    category: "Modern & Minimal",
    theme: "modern",
    names: ["Soft Minimal", "Geometric Line", "Polaroid Studio", "Neon Outline", "Monochrome Grid", "Scandinavian"],
    colors: ["#687381", "#4d79a5", "#bcb2a2", "#7d67dd", "#292d35", "#a38d6f"],
  },
  {
    category: "Vintage & Classic",
    theme: "vintage",
    names: ["Antique Gold", "Rosewood Grain", "Victorian Scroll", "Sepia Postcard", "Classic Cameo"],
    colors: ["#b38b46", "#805744", "#8f7357", "#ad825b", "#a18a69"],
  },
  {
    category: "Festival & Celebration",
    theme: "festival",
    names: ["Festival Lights", "Diwali Glow", "Holi Splash", "Winter Sparkle", "New Year Burst"],
    colors: ["#e2a643", "#db8735", "#ce5a9b", "#5f84b7", "#d5a548"],
  },
  {
    category: "Artistic & Creative",
    theme: "artistic",
    names: ["Watercolor Wash", "Abstract Brush", "Neon Gallery", "Prism Mosaic", "Ink Sketch"],
    colors: ["#6e9d8c", "#ca765b", "#8166ce", "#4e9eaf", "#41454d"],
  },
  {
    category: "Kids & Cartoon",
    theme: "kids",
    names: ["Happy Stars", "Rainbow Doodles", "Playful Clouds", "Tiny Garden"],
    colors: ["#f0a94e", "#69a9cf", "#a98bd4", "#70aa79"],
  },
];

export const FRAME_COLLECTION = FRAME_GROUPS.flatMap((group) => group.names.map((name, index) => ({
  id: `${group.theme}-${index + 1}`,
  name,
  category: group.category,
  theme: group.theme,
  color: group.colors[index],
  variation: index,
  source: "Original local SVG artwork",
})));

const CATEGORIES = ["All frames", ...FRAME_GROUPS.map((group) => group.category)];
const escapeXml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&apos;",
}[character]));

function flower(cx, cy, size, color, accent, rotation = 0) {
  const petals = Array.from({ length: 6 }, (_, index) => {
    const angle = index * 60;
    return `<ellipse cx="${cx}" cy="${cy - size * 0.62}" rx="${size * 0.25}" ry="${size * 0.48}" transform="rotate(${angle} ${cx} ${cy})" fill="${color}" opacity=".82"/>`;
  }).join("");
  return `<g transform="rotate(${rotation} ${cx} ${cy})">${petals}<circle cx="${cx}" cy="${cy}" r="${size * 0.24}" fill="${accent}"/></g>`;
}

function heart(cx, cy, size, color, rotation = 0) {
  return `<path d="M ${cx} ${cy + size * .34} C ${cx - size * .95} ${cy - size * .28}, ${cx - size * .56} ${cy - size * .95}, ${cx} ${cy - size * .45} C ${cx + size * .56} ${cy - size * .95}, ${cx + size * .95} ${cy - size * .28}, ${cx} ${cy + size * .34} Z" transform="rotate(${rotation} ${cx} ${cy})" fill="${color}" opacity=".88"/>`;
}

function star(cx, cy, size, color, rotation = 0) {
  return `<path d="M ${cx} ${cy - size} L ${cx + size * .24} ${cy - size * .24} L ${cx + size} ${cy} L ${cx + size * .24} ${cy + size * .24} L ${cx} ${cy + size} L ${cx - size * .24} ${cy + size * .24} L ${cx - size} ${cy} L ${cx - size * .24} ${cy - size * .24} Z" transform="rotate(${rotation} ${cx} ${cy})" fill="${color}"/>`;
}

function cornerMotif(frame) {
  const { theme, color, variation } = frame;
  const points = [
    { x: 86, y: 86, sx: 1, sy: 1 },
    { x: 714, y: 86, sx: -1, sy: 1 },
    { x: 86, y: 914, sx: 1, sy: -1 },
    { x: 714, y: 914, sx: -1, sy: -1 },
  ];
  return points.map(({ x, y, sx, sy }, index) => {
    const rotate = (variation * 17 + index * 11) % 40 - 20;
    if (theme === "floral") {
      return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 0 C12 24 28 30 55 28 M8 8 C28 4 34 18 42 38" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/><ellipse cx="22" cy="18" rx="8" ry="15" transform="rotate(-38 22 18)" fill="${color}" opacity=".72"/><ellipse cx="42" cy="31" rx="7" ry="13" transform="rotate(42 42 31)" fill="${color}" opacity=".72"/>${flower(12, 12, 18, color, "#f2c877", rotate)}</g>`;
    }
    if (theme === "love") {
      return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 4 Q34 4 48 38 M4 0 Q4 34 38 48" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>${heart(26, 27, 21, color, rotate)}<circle cx="54" cy="15" r="3" fill="#edc58e"/></g>`;
    }
    if (theme === "wedding" || theme === "vintage") {
      return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 54 C5 14 18 5 54 0 M7 48 C22 45 21 24 47 8 M18 50 C28 37 37 36 52 28 M5 17 C20 22 25 14 29 5" fill="none" stroke="${color}" stroke-width="${theme === "wedding" ? 5 : 6}" stroke-linecap="round"/><circle cx="8" cy="8" r="5" fill="#f3e5bf"/><circle cx="53" cy="53" r="4" fill="${color}"/><path d="M31 0 l7 7 -7 7 -7-7z" fill="${color}" opacity=".85"/></g>`;
    }
    if (theme === "birthday" || theme === "festival") {
      return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${star(20, 20, 13 + (variation % 3) * 2, color, rotate)}<circle cx="48" cy="8" r="5" fill="#f4c664"/><circle cx="9" cy="51" r="4" fill="#e9879b"/><path d="M42 25 q14 10 0 20" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/></g>`;
    }
    if (theme === "kids") {
      return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><circle cx="25" cy="25" r="22" fill="#fff" stroke="${color}" stroke-width="4"/><circle cx="18" cy="22" r="2.5" fill="#404653"/><circle cx="32" cy="22" r="2.5" fill="#404653"/><path d="M17 33 Q25 40 33 33" fill="none" stroke="#404653" stroke-width="3" stroke-linecap="round"/>${star(54, 6, 8, "#f1c354", rotate)}</g>`;
    }
    if (theme === "artistic") {
      return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M4 48 Q18 6 53 5 M8 54 Q23 28 50 24" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/><circle cx="17" cy="18" r="7" fill="#f1bf71"/><circle cx="45" cy="48" r="5" fill="#c47b89"/></g>`;
    }
    return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 48 V0 H48 M8 38 V8 H38" fill="none" stroke="${color}" stroke-width="${variation === 3 ? 8 : 4}" stroke-linecap="round"/><circle cx="14" cy="14" r="4" fill="${color}"/></g>`;
  }).join("");
}

function frameSvg(frame) {
  const { theme, color, variation } = frame;
  const dash = variation % 2 ? "12 10" : "none";
  const edge = theme === "modern" && variation === 3 ? "#7f65e8" : color;
  const edgeWidth = theme === "modern" ? (variation === 2 ? 18 : 6) : theme === "vintage" ? 14 : 9;
  const decorations = cornerMotif(frame);
  const topMarks = Array.from({ length: 5 }, (_, index) => {
    const x = 230 + index * 85;
    if (theme === "floral") return flower(x, 58, 12, color, "#f1c678", variation * 9 + index * 17);
    if (theme === "love") return heart(x, 55, 10 + (index % 2) * 2, color, variation * 6 + index * 12);
    if (theme === "birthday" || theme === "festival" || theme === "kids") return star(x, 55, 7 + (index % 2) * 3, index % 2 ? color : "#e4b85e", variation * 11);
    if (theme === "artistic") return `<circle cx="${x}" cy="55" r="${8 + (index % 3) * 3}" fill="none" stroke="${color}" stroke-width="4"/><circle cx="${x}" cy="55" r="3" fill="#e1a95e"/>`;
    return `<circle cx="${x}" cy="55" r="${variation % 3 === 0 ? 4 : 2}" fill="${color}"/>`;
  }).join("");
  const special = frame.name === "Polaroid Studio"
    ? `<path d="M62 865 H738 V962 H62 Z" fill="#fffdf8" opacity=".97"/><path d="M62 865 H738" stroke="#c8c0b5" stroke-width="3"/>`
    : frame.name === "Rosewood Grain"
      ? `<path d="M42 170 H72 M728 290 H758 M42 660 H72 M728 800 H758" stroke="#4d342a" stroke-width="12" opacity=".45"/><path d="M54 120 H746 M54 880 H746" stroke="#d4b28b" stroke-width="3" opacity=".8"/>`
      : frame.name === "Neon Outline" || frame.name === "Neon Gallery"
        ? `<rect x="48" y="48" width="704" height="904" rx="28" fill="none" stroke="#b48cff" stroke-width="3" opacity=".85"/><path d="M80 80 H150 M650 920 H720" stroke="#79efff" stroke-width="5" stroke-linecap="round"/>`
        : "";
  const background = theme === "vintage" && variation === 1
    ? `<rect x="24" y="24" width="752" height="952" rx="28" fill="none" stroke="#805744" stroke-width="28" opacity=".18"/>`
    : "";
  const accent = theme === "wedding" || theme === "vintage" ? "#f5e5bd" : "#ffffff";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_WIDTH}" height="${FRAME_HEIGHT}" viewBox="0 0 ${DESIGN_WIDTH} ${DESIGN_HEIGHT}" preserveAspectRatio="none">
    <defs>
      <linearGradient id="frame-metal-${frame.id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${accent}"/><stop offset=".46" stop-color="${edge}"/><stop offset="1" stop-color="${accent}"/></linearGradient>
    </defs>
    ${background}
    <rect x="28" y="28" width="744" height="944" rx="${theme === "kids" ? 54 : 30}" fill="none" stroke="${theme === "wedding" || theme === "vintage" ? `url(#frame-metal-${frame.id})` : edge}" stroke-width="${edgeWidth}" stroke-dasharray="${dash}"/>
    <rect x="48" y="48" width="704" height="904" rx="${theme === "modern" ? 10 : 24}" fill="none" stroke="${theme === "modern" ? edge : accent}" stroke-width="${theme === "modern" ? 2 : 3}" opacity=".8"/>
    ${decorations}
    ${topMarks}
    ${special}
    <path d="M84 160 V242 M716 160 V242 M84 758 V840 M716 758 V840" stroke="${edge}" stroke-width="3" stroke-linecap="round" opacity=".7"/>
  </svg>`;
}

function dataUri(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function readFavorites() {
  try {
    const value = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    return new Set(Array.isArray(value) ? value.filter((id) => typeof id === "string") : []);
  } catch (error) {
    console.warn("Could not read saved frame favorites.", error);
    return new Set();
  }
}

export function setupFrameStudio({ loadImage, addDpiMetadata, openCrop }) {
  const gallery = document.querySelector("#frameGallery");
  const categoryFilters = document.querySelector("#frameCategoryFilters");
  const searchInput = document.querySelector("#frameSearch");
  const loadMoreButton = document.querySelector("#frameLoadMore");
  const galleryStatus = document.querySelector("#frameGalleryStatus");
  const editorPanel = document.querySelector("#frameEditorPanel");
  const canvas = document.querySelector("#frameCanvas");
  const photoInput = document.querySelector("#framePhotoInput");
  const uploadLabel = document.querySelector("#framePhotoDropZone");
  const frameName = document.querySelector("#frameSelectedName");
  const photoInfo = document.querySelector("#framePhotoInfo");
  const status = document.querySelector("#frameStudioStatus");
  const zoomInput = document.querySelector("#frameZoom");
  const zoomValue = document.querySelector("#frameZoomValue");
  const horizontalInput = document.querySelector("#frameHorizontal");
  const horizontalValue = document.querySelector("#frameHorizontalValue");
  const verticalInput = document.querySelector("#frameVertical");
  const verticalValue = document.querySelector("#frameVerticalValue");
  const cropButton = document.querySelector("#frameCropButton");
  const resetButton = document.querySelector("#frameResetButton");
  const previewButton = document.querySelector("#framePreviewButton");
  const previewDialog = document.querySelector("#framePreviewDialog");
  const previewImage = document.querySelector("#framePreviewImage");
  const previewInfo = document.querySelector("#framePreviewInfo");
  const previewCloseButton = document.querySelector("#framePreviewClose");
  const previewDownloadButton = document.querySelector("#framePreviewDownload");
  const pageColorInput = document.querySelector("#frameBackgroundColor");
  const pageColorValue = document.querySelector("#frameBackgroundValue");

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not create the frame editor canvas.");
  let selectedCategory = CATEGORIES[0];
  let visibleCount = PAGE_SIZE;
  let selectedFrame = null;
  let selectedFrameImage = null;
  let photo = null;
  let photoFile = null;
  let pageColor = pageColorInput.value;
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;
  let drag = null;
  let loadVersion = 0;
  const favorites = readFavorites();

  canvas.width = FRAME_WIDTH;
  canvas.height = FRAME_HEIGHT;

  function setStatus(message, kind = "info") {
    status.textContent = message;
    status.classList.toggle("is-error", kind === "error");
    status.classList.toggle("is-success", kind === "success");
  }

  function filteredFrames() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    return FRAME_COLLECTION.filter((frame) => (
      (selectedCategory === CATEGORIES[0] || frame.category === selectedCategory)
      && (!query || `${frame.name} ${frame.category}`.toLocaleLowerCase().includes(query))
    ));
  }

  function renderCategoryFilters() {
    categoryFilters.replaceChildren();
    CATEGORIES.forEach((category) => {
      const count = category === CATEGORIES[0]
        ? FRAME_COLLECTION.length
        : FRAME_COLLECTION.filter((frame) => frame.category === category).length;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "frame-category-filter";
      button.classList.toggle("is-active", selectedCategory === category);
      button.textContent = `${category} · ${count}`;
      button.setAttribute("aria-pressed", String(selectedCategory === category));
      button.addEventListener("click", () => {
        selectedCategory = category;
        visibleCount = PAGE_SIZE;
        renderCategoryFilters();
        renderGallery();
      });
      categoryFilters.append(button);
    });
  }

  function renderGallery() {
    gallery.replaceChildren();
    const results = filteredFrames();
    results.slice(0, visibleCount).forEach((frame) => {
      const card = document.createElement("article");
      card.className = "frame-card";
      card.classList.toggle("is-selected", selectedFrame?.id === frame.id);
      const preview = document.createElement("div");
      preview.className = "frame-card-preview";
      const sample = document.createElement("span");
      sample.className = "frame-card-sample";
      sample.setAttribute("aria-hidden", "true");
      const image = document.createElement("img");
      image.className = "frame-card-art";
      image.src = dataUri(frameSvg(frame));
      image.alt = `${frame.name} photo frame preview`;
      image.loading = "lazy";
      image.decoding = "async";
      image.addEventListener("error", () => {
        image.hidden = true;
        card.classList.add("has-preview-error");
        galleryStatus.textContent = `Preview unavailable for ${frame.name}; try another frame.`;
      }, { once: true });
      preview.append(sample, image);

      const details = document.createElement("div");
      details.className = "frame-card-details";
      const title = document.createElement("strong");
      title.textContent = frame.name;
      const category = document.createElement("span");
      category.textContent = frame.category;
      const actions = document.createElement("div");
      actions.className = "frame-card-actions";
      const favoriteButton = document.createElement("button");
      favoriteButton.type = "button";
      favoriteButton.className = "frame-favorite";
      favoriteButton.textContent = favorites.has(frame.id) ? "★" : "☆";
      favoriteButton.setAttribute("aria-label", favorites.has(frame.id) ? `Remove ${frame.name} from favorites` : `Add ${frame.name} to favorites`);
      favoriteButton.setAttribute("aria-pressed", String(favorites.has(frame.id)));
      favoriteButton.addEventListener("click", () => {
        if (favorites.has(frame.id)) favorites.delete(frame.id);
        else favorites.add(frame.id);
        try {
          localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]));
        } catch (error) {
          console.warn("Could not save frame favorites.", error);
          galleryStatus.textContent = "Favorite could not be saved in this browser.";
        }
        renderGallery();
      });
      const applyButton = document.createElement("button");
      applyButton.type = "button";
      applyButton.className = "primary-button frame-apply-button";
      applyButton.textContent = selectedFrame?.id === frame.id ? "Selected" : "Apply frame";
      applyButton.setAttribute("aria-label", `Apply ${frame.name} frame`);
      applyButton.addEventListener("click", () => applyFrame(frame));
      actions.append(favoriteButton, applyButton);
      details.append(title, category, actions);
      card.append(preview, details);
      gallery.append(card);
    });
    galleryStatus.textContent = results.length
      ? `Showing ${Math.min(visibleCount, results.length)} of ${results.length} frames. Original local SVG artwork.`
      : "No frames match your search.";
    loadMoreButton.hidden = visibleCount >= results.length;
    loadMoreButton.disabled = visibleCount >= results.length;
  }

  function renderComposite(targetContext, width, height) {
    const scaleX = width / FRAME_WIDTH;
    const scaleY = height / FRAME_HEIGHT;
    targetContext.setTransform(1, 0, 0, 1, 0, 0);
    targetContext.clearRect(0, 0, width, height);
    targetContext.fillStyle = pageColor;
    targetContext.fillRect(0, 0, width, height);
    targetContext.scale(scaleX, scaleY);
    targetContext.imageSmoothingEnabled = true;
    targetContext.imageSmoothingQuality = "high";
    if (photo) {
      const coverScale = Math.max(PHOTO_AREA.width / photo.naturalWidth, PHOTO_AREA.height / photo.naturalHeight) * zoom;
      const drawWidth = photo.naturalWidth * coverScale;
      const drawHeight = photo.naturalHeight * coverScale;
      const centerX = Math.max(
        PHOTO_AREA.x + PHOTO_AREA.width - drawWidth / 2,
        Math.min(PHOTO_AREA.x + drawWidth / 2, PHOTO_AREA.x + PHOTO_AREA.width / 2 + offsetX),
      );
      const centerY = Math.max(
        PHOTO_AREA.y + PHOTO_AREA.height - drawHeight / 2,
        Math.min(PHOTO_AREA.y + drawHeight / 2, PHOTO_AREA.y + PHOTO_AREA.height / 2 + offsetY),
      );
      targetContext.save();
      targetContext.beginPath();
      targetContext.rect(PHOTO_AREA.x, PHOTO_AREA.y, PHOTO_AREA.width, PHOTO_AREA.height);
      targetContext.clip();
      targetContext.drawImage(photo, centerX - drawWidth / 2, centerY - drawHeight / 2, drawWidth, drawHeight);
      targetContext.restore();
    }
    if (selectedFrameImage) targetContext.drawImage(selectedFrameImage, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
  }

  function renderEditor() {
    renderComposite(context, canvas.width, canvas.height);
    cropButton.disabled = !photo;
    previewButton.disabled = !photo || !selectedFrameImage;
    resetButton.disabled = !photo;
    zoomInput.disabled = !photo;
    horizontalInput.disabled = !photo;
    verticalInput.disabled = !photo;
    if (photo) photoInfo.textContent = `${photoFile.name} · ${photo.naturalWidth} × ${photo.naturalHeight} px`;
    else photoInfo.textContent = "Upload a photo to begin.";
  }

  function syncControls() {
    zoomInput.value = String(Math.round(zoom * 100));
    zoomValue.textContent = `${zoomInput.value}%`;
    const horizontal = Math.max(-50, Math.min(50, Math.round((offsetX / PHOTO_AREA.width) * 100)));
    const vertical = Math.max(-50, Math.min(50, Math.round((offsetY / PHOTO_AREA.height) * 100)));
    horizontalInput.value = String(horizontal);
    verticalInput.value = String(vertical);
    horizontalValue.textContent = `${horizontal > 0 ? "+" : ""}${horizontal}%`;
    verticalValue.textContent = `${vertical > 0 ? "+" : ""}${vertical}%`;
  }

  async function applyFrame(frame) {
    const version = ++loadVersion;
    selectedFrame = frame;
    selectedFrameImage = null;
    editorPanel.hidden = false;
    frameName.textContent = frame.name;
    setStatus(`Loading ${frame.name}…`);
    renderGallery();
    renderEditor();
    try {
      const imageBlob = new Blob([frameSvg(frame)], { type: "image/svg+xml" });
      const image = await loadImage(imageBlob);
      if (version !== loadVersion) return;
      selectedFrameImage = image;
      renderEditor();
      setStatus(photo ? `${frame.name} applied to your photo.` : `${frame.name} selected. Upload a photo to begin.`, "success");
      editorPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (error) {
      if (version !== loadVersion) return;
      setStatus(`Could not load this frame: ${error instanceof Error ? error.message : "Unknown error."}`, "error");
    }
  }

  async function loadPhoto(file) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setStatus("Choose a JPG, PNG, or WebP photo.", "error");
      return;
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setStatus("Photo size must be between 1 byte and 20 MB.", "error");
      return;
    }
    const version = ++loadVersion;
    setStatus("Loading your photo…");
    try {
      const image = await loadImage(file);
      if (version !== loadVersion) return;
      photo = image;
      photoFile = file;
      zoom = 1;
      offsetX = 0;
      offsetY = 0;
      syncControls();
      renderEditor();
      setStatus(selectedFrame ? `${selectedFrame.name} is ready. Drag the photo or adjust zoom and position.` : "Photo loaded. Choose a frame to continue.", "success");
    } catch (error) {
      if (version !== loadVersion) return;
      setStatus(`Could not load the photo: ${error instanceof Error ? error.message : "Unknown error."}`, "error");
    }
  }

  async function cropPhoto() {
    if (!photo || !openCrop) return;
    const currentPhoto = photo;
    const currentFile = photoFile;
    openCrop(photo, PHOTO_AREA.width / PHOTO_AREA.height, async (blob) => {
      const cropped = await loadImage(blob);
      if (photo !== currentPhoto) return;
      photo = cropped;
      photoFile = new File([blob], currentFile.name.replace(/\.[^.]+$/, "") + "-cropped.png", { type: "image/png" });
      zoom = 1;
      offsetX = 0;
      offsetY = 0;
      syncControls();
      renderEditor();
      setStatus("Photo crop applied.", "success");
    });
  }

  function openPreview() {
    if (!photo || !selectedFrameImage) return;
    try {
      renderEditor();
      previewImage.src = canvas.toDataURL("image/png");
      previewImage.alt = `Preview of ${photoFile.name} with ${selectedFrame.name}`;
      previewInfo.textContent = `${selectedFrame.name} · high-quality PNG available`;
      previewDialog.showModal();
    } catch (error) {
      setStatus(`Could not prepare the preview: ${error instanceof Error ? error.message : "Unknown error."}`, "error");
    }
  }

  async function downloadComposite() {
    if (!photo || !selectedFrameImage) return;
    const output = document.createElement("canvas");
    output.width = EXPORT_WIDTH;
    output.height = EXPORT_HEIGHT;
    const outputContext = output.getContext("2d");
    if (!outputContext) {
      setStatus("Your browser could not prepare the high-quality image.", "error");
      return;
    }
    renderComposite(outputContext, output.width, output.height);
    try {
      const blob = await new Promise((resolve, reject) => {
        output.toBlob((result) => result ? resolve(result) : reject(new Error("The framed image could not be created.")), "image/png");
      });
      const printReadyBlob = await addDpiMetadata(blob, 300);
      const url = URL.createObjectURL(printReadyBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bajigar-${selectedFrame.id}-framed.png`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("High-quality framed photo downloaded.", "success");
    } catch (error) {
      setStatus(`Download failed: ${error instanceof Error ? error.message : "Unknown error."}`, "error");
    } finally {
      output.width = 0;
      output.height = 0;
    }
  }

  renderCategoryFilters();
  renderGallery();
  renderEditor();

  searchInput.addEventListener("input", () => {
    visibleCount = PAGE_SIZE;
    renderGallery();
  });
  loadMoreButton.addEventListener("click", () => {
    visibleCount += PAGE_SIZE;
    renderGallery();
  });
  photoInput.addEventListener("change", (event) => {
    loadPhoto(event.target.files[0]);
    event.target.value = "";
  });
  uploadLabel.addEventListener("dragover", (event) => {
    event.preventDefault();
    uploadLabel.classList.add("is-dragging");
  });
  uploadLabel.addEventListener("dragleave", (event) => {
    if (!uploadLabel.contains(event.relatedTarget)) uploadLabel.classList.remove("is-dragging");
  });
  uploadLabel.addEventListener("drop", (event) => {
    event.preventDefault();
    uploadLabel.classList.remove("is-dragging");
    loadPhoto(event.dataTransfer.files[0]);
  });

  zoomInput.addEventListener("input", () => {
    zoom = Number(zoomInput.value) / 100;
    syncControls();
    renderEditor();
  });
  horizontalInput.addEventListener("input", () => {
    offsetX = PHOTO_AREA.width * Number(horizontalInput.value) / 100;
    syncControls();
    renderEditor();
  });
  verticalInput.addEventListener("input", () => {
    offsetY = PHOTO_AREA.height * Number(verticalInput.value) / 100;
    syncControls();
    renderEditor();
  });
  pageColorInput.addEventListener("input", () => {
    pageColor = pageColorInput.value;
    pageColorValue.textContent = pageColor.toUpperCase();
    renderEditor();
  });
  resetButton.addEventListener("click", () => {
    zoom = 1;
    offsetX = 0;
    offsetY = 0;
    syncControls();
    renderEditor();
    setStatus("Photo framing reset.", "success");
  });
  cropButton.addEventListener("click", cropPhoto);
  previewButton.addEventListener("click", openPreview);
  previewDownloadButton.addEventListener("click", downloadComposite);
  previewCloseButton.addEventListener("click", () => previewDialog.close());

  canvas.addEventListener("pointerdown", (event) => {
    if (!photo || (event.pointerType === "mouse" && event.button !== 0)) return;
    drag = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX,
      offsetY,
    };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add("is-dragging");
    event.preventDefault();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    offsetX = Math.max(-PHOTO_AREA.width / 2, Math.min(PHOTO_AREA.width / 2, drag.offsetX + ((event.clientX - drag.x) / bounds.width) * FRAME_WIDTH));
    offsetY = Math.max(-PHOTO_AREA.height / 2, Math.min(PHOTO_AREA.height / 2, drag.offsetY + ((event.clientY - drag.y) / bounds.height) * FRAME_HEIGHT));
    syncControls();
    renderEditor();
  });
  function finishDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag = null;
    canvas.classList.remove("is-dragging");
  }
  canvas.addEventListener("pointerup", finishDrag);
  canvas.addEventListener("pointercancel", finishDrag);
  canvas.addEventListener("lostpointercapture", finishDrag);
  canvas.addEventListener("wheel", (event) => {
    if (!photo) return;
    event.preventDefault();
    zoom = Math.max(1, Math.min(2.5, zoom + (event.deltaY < 0 ? 0.05 : -0.05)));
    syncControls();
    renderEditor();
  }, { passive: false });

  return { applyFrame, loadPhoto };
}
