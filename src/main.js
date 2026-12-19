import "./style.css";
import { removeBackground } from "@imgly/background-removal";
import { setupBulkFeature } from "./bulk.js";
import { setupEditorAssistant } from "./assistant.js";
import { setupImageResizer } from "./image-resizer.js";
import { setupAboutContact } from "./about-contact.js";
import { setupFrameStudio } from "./frame-studio.js";

const DPI = 300;
const MM_PER_INCH = 25.4;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const REMOTE_IMAGE_EXTENSIONS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const A4_SIZES = {
  portrait: { width: 210, height: 297, label: "A4 Portrait · 210 × 297 mm" },
  landscape: { width: 297, height: 210, label: "A4 Landscape · 297 × 210 mm" },
};
const PHOTO_SIZES = {
  "35x45": { width: 35, height: 45, label: "Passport · 35 × 45 mm" },
  "25x35": { width: 25, height: 35, label: "Visa · 25 × 35 mm" },
  "40x50": { width: 40, height: 50, label: "Portrait · 40 × 50 mm" },
  "50x50": { width: 50, height: 50, label: "Square · 50 × 50 mm" },
};
const COLORS = ["#ffffff", "#dcecff", "#2563eb", "#e5484d", "#e5e7eb", "#171b24"];
const BACKGROUND_CATEGORIES = ["All", "Nature", "Wedding", "Birthday", "Holiday"];
const BACKGROUND_PRESETS = [
  {
    id: "open-meadow",
    name: "Open Meadow",
    category: "Nature",
    image: "/backgrounds/open-meadow.jpg",
    preview: "/backgrounds/thumbs/open-meadow.jpg",
    source: "https://www.pexels.com/photo/peaceful-estonian-countryside-landscape-34003610/",
  },
  {
    id: "sunrise-beach",
    name: "Sunrise Beach",
    category: "Holiday",
    image: "/backgrounds/sunrise-beach.jpg",
    preview: "/backgrounds/thumbs/sunrise-beach.jpg",
    source: "https://www.pexels.com/photo/playa-en-el-amanecer-21299269/",
  },
  {
    id: "wedding-garden-arch",
    name: "Seaside Wedding Arch",
    category: "Wedding",
    image: "/backgrounds/wedding-garden-arch.jpg",
    preview: "/backgrounds/thumbs/wedding-garden-arch.jpg",
    source: "https://www.pexels.com/photo/garden-gate-by-sea-13891755/",
  },
  {
    id: "birthday-banner",
    name: "Birthday Banner",
    category: "Birthday",
    image: "/backgrounds/birthday-pastel-party.jpg",
    preview: "/backgrounds/thumbs/birthday-pastel-party.jpg",
    source: "https://www.pexels.com/photo/hanging-birthday-banner-letters-on-a-window-pane-631497/",
  },
];

document.querySelector("#app").innerHTML = `
  <header class="topbar">
    <a class="brand" href="#" aria-label="BAJIGAR Editor home">
      <span class="brand-mark" aria-hidden="true">B</span>
      <span>BAJIGAR <span class="brand-light">Editor</span></span>
    </a>
    <div class="studio-mode-switch header-mode-switch" role="tablist" aria-label="Editor mode">
      <button class="studio-mode-tab" id="singlePhotoTab" type="button" role="tab" aria-controls="singlePhotoWorkspace" aria-selected="false">Photo Editor</button>
      <button class="studio-mode-tab" id="bulkSheetsTab" type="button" role="tab" aria-controls="bulk-tools" aria-selected="false">Passport Size</button>
      <button class="studio-mode-tab" id="imageResizerTab" type="button" role="tab" aria-controls="imageResizerWorkspace" aria-selected="false">Image Resizer</button>
      <button class="studio-mode-tab" id="frameStudioTab" type="button" role="tab" aria-controls="frameStudioWorkspace" aria-selected="false">Frame Studio</button>
    </div>
    <div class="topbar-tools">
      <div class="theme-switch" role="group" aria-label="Color theme">
        <button class="theme-button is-active" id="whiteThemeBtn" type="button" aria-label="Use white mode" aria-pressed="true"><span aria-hidden="true">☼</span> White</button>
        <button class="theme-button" id="darkThemeBtn" type="button" aria-label="Use dark mode" aria-pressed="false"><span aria-hidden="true">☾</span> Dark</button>
      </div>
    </div>
  </header>

  <main class="app-shell">
    <section class="main-content" id="studio">
      <div class="workspace-grid" id="singlePhotoWorkspace" role="tabpanel" aria-labelledby="singlePhotoTab">
        <section class="preview-column" aria-label="Photo preview">
          <section class="panel upload-panel">
              <div class="panel-heading">
                <div><h2>Your photo</h2><p>Upload an image to start</p></div>
                <div class="upload-orientation-switch orientation-switch" role="group" aria-label="A4 page orientation">
                  <button class="orientation-button is-active" id="portraitOrientationBtn" type="button" aria-pressed="true">Portrait</button>
                  <button class="orientation-button" id="landscapeOrientationBtn" type="button" aria-pressed="false">Landscape</button>
                </div>
              </div>

              <div class="upload-zone" id="dropZone" tabindex="0" role="group" aria-label="Add or drop a photo">
                <input id="photoInput" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden>
                <div class="upload-empty" id="uploadEmpty">
                  <button class="upload-icon picture-picker" id="picturePickerBtn" type="button" aria-label="Add a photo" title="Add a photo">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m5 17 4-4 3 3 2-2 5 4M18 3v5m-2.5-2.5h5"/></svg>
                  </button>
                  <button class="primary-button upload-button" id="browseBtn" type="button">Upload photo</button>
                </div>
                <canvas id="photoCanvas" aria-label="Edited A4 photo preview. Drag to reposition the photo." title="Drag to reposition the photo" hidden></canvas>
                <span class="photo-dimensions" id="dimensionBadge" hidden></span>
              </div>

              <div class="preview-footer">
                <div class="photo-info" id="photoInfo"><span class="info-dot"></span><span>No photo uploaded</span></div>
                <div class="preview-actions">
                  <button class="subtle-button" id="replacePhotoBtn" type="button" hidden>Replace</button>
                  <button class="outline-button" id="cropPhotoBtn" type="button" disabled>Crop photo</button>
                  <button class="outline-button" id="autoFixBtn" type="button" disabled>Auto Edit</button>
                  <button class="outline-button" id="enhancePhotoBtn" type="button" disabled>Enhance</button>
                </div>
              </div>

              <div class="status-box" id="statusBox" role="status" aria-live="polite">
                <span class="status-indicator"></span><span id="statusText">Upload a photo to begin.</span>
              </div>

              <button class="primary-button remove-button" id="removeBgBtn" type="button" disabled>
                <span class="sparkle">✦</span><span id="removeButtonText">Remove Background</span><span class="button-arrow">↗</span>
              </button>
              <button class="primary-button single-preview-button" id="previewPhotoBtn" type="button" disabled>Download Your Photo <span>↓</span></button>
          </section>
        </section>

        <aside class="panel controls-panel" aria-label="Photo editing controls">
          <section class="control-section">
            <div class="section-title"><h3>Background</h3></div>
            <div class="field-label">Choose a color</div>
            <div class="swatch-row" id="colorSwatches"></div>
            <label class="custom-color" for="customColor"><span class="color-wheel">◉</span><span>Custom color</span><input id="customColor" type="color" value="#f5f7fa" aria-label="Choose a custom background color"><span class="color-value" id="colorValue">#F5F7FA</span></label>
            <input id="backgroundInput" type="file" accept="image/*" hidden>
            <button class="background-upload" id="backgroundUploadBtn" type="button"><span>＋</span> Upload a background image</button>
            <label class="background-url-label" for="backgroundUrlInput">Or use an internet image</label>
            <form class="background-url-form" id="backgroundUrlForm" novalidate>
              <input class="background-url-input" id="backgroundUrlInput" type="url" inputmode="url" autocomplete="url" placeholder="Paste image address or Google imgres link" aria-label="Internet background image URL">
              <button class="background-url-button" id="backgroundUrlButton" type="submit">Apply</button>
            </form>
            <p class="background-url-hint">JPG, PNG or WebP · up to 20 MB. For Google search results, copy the image address.</p>
            <div class="background-gallery-heading"><div class="field-label">Photo backgrounds</div><span class="background-people-free">No people</span></div>
            <div class="background-filter-row" id="backgroundFilters" role="group" aria-label="Filter photo backgrounds"></div>
            <div class="background-presets-grid" id="backgroundPresets"></div>
            <p class="background-gallery-note">Open scenes leave room for portraits or groups. Remove the original background to place your photo in front.</p>
          </section>

          <section class="control-section">
            <div class="section-title"><h3>Position &amp; scale</h3></div>
            <p class="position-hint">Drag to reposition · scroll or pinch to zoom</p>
            <label class="range-label" for="zoomInput"><span>Zoom</span><output id="zoomValue">100%</output></label>
            <input class="range-input" id="zoomInput" type="range" min="50" max="200" value="100" step="1" disabled>
            <label class="range-label position-label" for="horizontalInput"><span>Horizontal position</span><output id="horizontalValue">Center</output></label>
            <input class="range-input" id="horizontalInput" type="range" min="-30" max="30" value="0" step="1" disabled>
            <label class="range-label position-label" for="verticalInput"><span>Vertical position</span><output id="verticalValue">Center</output></label>
            <input class="range-input" id="verticalInput" type="range" min="-30" max="30" value="0" step="1" disabled>
            <label class="range-label position-label" for="rotationInput"><span>Rotation</span><output id="rotationValue">0°</output></label>
            <input class="range-input" id="rotationInput" type="range" min="-180" max="180" value="0" step="1" disabled>
            <div class="edit-action-row">
              <button class="reset-button" id="flipHorizontalBtn" type="button" aria-pressed="false" disabled>↔ Flip horizontal</button>
              <button class="reset-button" id="flipVerticalBtn" type="button" aria-pressed="false" disabled>↕ Flip vertical</button>
              <button class="reset-button" id="centerBtn" type="button" disabled><span>⊙</span> Reset edits</button>
            </div>
          </section>

          <section class="control-section">
            <div class="section-title"><h3>Light &amp; color</h3></div>
            <label class="range-label" for="brightnessInput"><span>Brightness</span><output id="brightnessValue">100%</output></label>
            <input class="range-input" id="brightnessInput" type="range" min="0" max="200" value="100" step="1" disabled>
            <label class="range-label position-label" for="contrastInput"><span>Contrast</span><output id="contrastValue">100%</output></label>
            <input class="range-input" id="contrastInput" type="range" min="0" max="200" value="100" step="1" disabled>
            <label class="range-label position-label" for="saturationInput"><span>Saturation</span><output id="saturationValue">100%</output></label>
            <input class="range-input" id="saturationInput" type="range" min="0" max="200" value="100" step="1" disabled>
          </section>

        </aside>
      </div>
      <section class="bulk-feature panel" id="bulk-tools" role="tabpanel" aria-labelledby="bulkSheetsTab" hidden>
        <div class="bulk-heading">
          <div>
            <div class="eyebrow">BATCH WORKFLOW</div>
            <h2 id="bulkHeading">Passport Size Photo Sheets</h2>
            <p>Prepare multiple people, set copies individually, and arrange them across print-ready A4 pages.</p>
          </div>
          <div class="bulk-heading-actions">
            <span class="paper-icon" aria-hidden="true">▤</span>
          </div>
        </div>

        <div class="bulk-workflow-layout">
          <div class="bulk-upload-column">
            <h3 class="bulk-column-title">Upload photos</h3>
            <div class="bulk-drop-zone" id="bulkDropZone">
              <input id="bulkPhotoInput" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" multiple hidden>
              <button class="bulk-upload-icon picture-picker" id="bulkPicturePickerBtn" type="button" aria-label="Add photos" title="Add photos">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m5 17 4-4 3 3 2-2 5 4M18 3v5m-2.5-2.5h5"/></svg>
              </button>
              <button class="primary-button bulk-upload-button" id="bulkBrowseBtn" type="button">Upload photos</button>
            </div>
            <div class="bulk-status" id="bulkStatus" role="status" aria-live="polite">Upload photos to begin. Background settings follow the Single photo controls.</div>
          </div>

          <div class="bulk-manage-column">
            <h3 class="bulk-column-title">Edit &amp; manage photos</h3>
            <div class="bulk-toolbar" id="bulkToolbar">
              <div class="bulk-settings">
                <label class="bulk-size-field" for="bulkPhotoSize">Photo size
                  <select class="select-field" id="bulkPhotoSize">
                    <option value="35x45">Passport · 35 × 45 mm</option>
                    <option value="25x35">Visa · 25 × 35 mm</option>
                    <option value="40x50">Portrait · 40 × 50 mm</option>
                    <option value="50x50">Square · 50 × 50 mm</option>
                    <option value="custom">Custom</option>
                  </select>
                </label>
                <div class="bulk-custom-size" id="bulkCustomSize" hidden>
                  <label>W <input id="bulkCustomWidth" type="number" min="10" max="100" step="0.5" value="35"> mm</label>
                  <label>H <input id="bulkCustomHeight" type="number" min="10" max="100" step="0.5" value="45"> mm</label>
                </div>
                <label>Spacing <span><input id="bulkGapInput" type="number" min="0" max="20" step="0.5" value="2"> mm</span></label>
                <label>Margin <span><input id="bulkMarginInput" type="number" min="0" max="30" step="0.5" value="5"> mm</span></label>
              </div>
              <div class="bulk-background-settings">
                <span>Background</span>
                <div class="bulk-background-swatches" id="bulkBackgroundSwatches" aria-label="Bulk sheet background colors"></div>
                <label class="bulk-custom-color" for="bulkCustomColor">
                  <input id="bulkCustomColor" type="color" value="#f5f7fa" aria-label="Choose a custom bulk background color">
                  <span>Custom</span>
                </label>
              </div>
              <div class="bulk-actions">
                <button class="subtle-button" id="bulkClearBtn" type="button" disabled>Clear all</button>
                <button class="outline-button" id="bulkProcessBtn" type="button" disabled>Remove Background</button>
                <button class="primary-button" id="bulkGenerateBtn" type="button" disabled>Generate A4 pages <span>→</span></button>
              </div>
            </div>
            <div class="bulk-gallery-column">
              <h3 class="bulk-column-title">Uploaded photos</h3>
              <div class="bulk-gallery" id="bulkGallery" aria-label="Uploaded photos"></div>
            </div>
          </div>
        </div>

        <section class="bulk-output-section" id="bulkOutputSection" aria-label="A4 output">
          <h3 class="bulk-column-title">A4 output</h3>
          <div class="bulk-output-empty" id="bulkOutputEmpty"><span>A4 sheets</span><strong>Generate pages to prepare them for printing</strong></div>
          <div class="bulk-pages" id="bulkPages" hidden>
            <div class="bulk-pages-heading">
              <div><h3>A4 sheets ready to print</h3><p id="bulkPageSummary"></p><p class="bulk-page-help">Drag photos to move them. Select a photo and scroll over it or use Zoom to change its framing.</p></div>
              <div class="bulk-pages-actions">
                <button class="outline-button" id="bulkDownloadBtn" type="button" disabled>Download all</button>
                <button class="primary-button" id="bulkPrintBtn" type="button" disabled>Print all</button>
              </div>
            </div>
            <div class="bulk-page-grid" id="bulkPageGrid" aria-label="Generated A4 sheets"></div>
          </div>
        </section>
      </section>
      <section class="image-resizer-workspace" id="imageResizerWorkspace" role="tabpanel" aria-labelledby="imageResizerTab" hidden>
        <div class="image-resizer-heading">
          <div><span class="image-resizer-eyebrow">LOCAL IMAGE TOOL</span><h1>Image Resizer</h1><p>Resize, convert, and compress images right in your browser.</p></div>
          <span class="image-resizer-private"><span aria-hidden="true">●</span> Images stay on this device</span>
        </div>
        <div class="image-resizer-layout">
          <section class="image-resizer-card image-resizer-controls" aria-label="Image resize settings">
            <label class="image-resizer-upload" id="imageResizerDropZone" for="imageResizerInput">
              <span class="image-resizer-upload-icon" aria-hidden="true">＋</span>
              <strong>Choose an image</strong>
              <span>or drag and drop it here</span>
              <small>JPG, PNG, WebP, and other browser-supported images</small>
              <input id="imageResizerInput" type="file" accept="image/*" hidden>
            </label>
            <div class="image-resizer-source" id="imageResizerSourceInfo" hidden></div>
            <div class="image-resizer-field-group">
              <h2>Dimensions</h2>
              <div class="image-resizer-dimensions">
                <label>Width (px)<input id="imageResizerWidth" type="number" min="1" max="10000" step="1" value="800" inputmode="numeric"></label>
                <span aria-hidden="true">×</span>
                <label>Height (px)<input id="imageResizerHeight" type="number" min="1" max="10000" step="1" value="600" inputmode="numeric"></label>
              </div>
              <p class="image-resizer-hint">Width and height are independent by default.</p>
              <div class="image-resizer-percentage">
                <label for="imageResizerPercentage">Resize by percentage</label>
                <div><input id="imageResizerPercentage" type="number" min="1" max="500" step="1" value="50" inputmode="numeric"><span>%</span><button class="outline-button" id="imageResizerApplyPercentage" type="button" disabled>Apply</button></div>
              </div>
            </div>
            <div class="image-resizer-field-group">
              <h2>Output</h2>
              <label class="image-resizer-select-label" for="imageResizerFormat">Format</label>
              <select id="imageResizerFormat">
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG</option>
              </select>
              <label class="image-resizer-quality-label" for="imageResizerQuality"><span>JPEG quality</span><output id="imageResizerQualityValue">85%</output></label>
              <input class="image-resizer-quality" id="imageResizerQuality" type="range" min="10" max="100" step="1" value="85">
              <label class="image-resizer-size-label" for="imageResizerTargetSize">Target file size (KB) <span>Optional</span></label>
              <input id="imageResizerTargetSize" type="number" min="1" max="100000" step="1" placeholder="e.g. 200" inputmode="numeric">
              <p class="image-resizer-hint">If needed, dimensions are reduced to get closer to the target.</p>
            </div>
            <button class="primary-button image-resizer-submit" id="imageResizerProcess" type="button" disabled>Resize image <span aria-hidden="true">→</span></button>
            <p class="image-resizer-status" id="imageResizerStatus" role="status" aria-live="polite">Choose an image to get started.</p>
          </section>
          <section class="image-resizer-card image-resizer-preview" aria-label="Image previews">
            <div class="image-resizer-preview-heading"><div><h2>Preview</h2><p>Compare your original and resized image.</p></div></div>
            <div class="image-resizer-empty" id="imageResizerEmpty"><span aria-hidden="true">▧</span><strong>Your image preview will appear here</strong><small>Choose an image to begin resizing.</small></div>
            <div class="image-resizer-preview-grid" id="imageResizerPreviewGrid" hidden>
              <figure><figcaption>Original <span id="imageResizerOriginalDimensions"></span></figcaption><div class="image-resizer-image-frame"><img id="imageResizerOriginalPreview" alt="Original image preview"></div></figure>
              <figure id="imageResizerResultPanel" hidden><figcaption>Resized <span id="imageResizerResultDimensions"></span></figcaption><div class="image-resizer-image-frame"><img id="imageResizerResultPreview" alt="Resized image preview"></div></figure>
            </div>
            <div class="image-resizer-result" id="imageResizerResultInfo" hidden><span id="imageResizerResultSummary"></span><a class="primary-button" id="imageResizerDownload" hidden>Download image <span aria-hidden="true">↓</span></a></div>
          </section>
        </div>
      </section>
      <section class="frame-studio-workspace" id="frameStudioWorkspace" role="tabpanel" aria-labelledby="frameStudioTab" hidden>
        <div class="frame-studio-heading">
          <div>
            <span class="frame-studio-eyebrow">PHOTO FRAME COLLECTION</span>
            <h1>Photo Frame Studio</h1>
            <p>Choose a frame, position your photo, and save a print-ready result.</p>
            <small>50 original vector frames · fast, local previews with no third-party image licensing.</small>
          </div>
          <span class="frame-studio-private"><span aria-hidden="true">●</span> Photos stay on this device</span>
        </div>
        <div class="frame-studio-layout">
          <section class="frame-gallery-panel" aria-label="Photo frame collection">
            <div class="frame-gallery-toolbar">
              <label class="frame-search-label" for="frameSearch">Search frames
                <input id="frameSearch" type="search" placeholder="Search by name or style" autocomplete="off">
              </label>
            </div>
            <div class="frame-category-filters" id="frameCategoryFilters" aria-label="Frame categories"></div>
            <div class="frame-gallery-grid" id="frameGallery" aria-live="polite"></div>
            <button class="outline-button frame-load-more" id="frameLoadMore" type="button">Load more frames</button>
            <p class="frame-gallery-status" id="frameGalleryStatus" role="status" aria-live="polite"></p>
          </section>
          <section class="frame-editor-panel" id="frameEditorPanel" aria-label="Frame editor" hidden>
            <div class="frame-editor-heading">
              <div><span class="frame-studio-eyebrow">YOUR COMPOSITION</span><h2 id="frameSelectedName">Choose a frame</h2></div>
              <span class="frame-selected-badge">Selected frame</span>
            </div>
            <label class="frame-photo-upload" id="framePhotoDropZone" for="framePhotoInput">
              <span aria-hidden="true">＋</span><strong>Upload or drop a photo</strong><small>JPG, PNG, or WebP · up to 20 MB</small>
              <input id="framePhotoInput" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden>
            </label>
            <div class="frame-editor-preview">
              <canvas id="frameCanvas" aria-label="Photo frame preview. Drag the photo to reposition." tabindex="0"></canvas>
            </div>
            <div class="frame-photo-info" id="framePhotoInfo" aria-live="polite">Upload a photo to begin.</div>
            <label class="frame-background-control" for="frameBackgroundColor">
              <span>A4 page background</span>
              <input id="frameBackgroundColor" type="color" value="#ffffff" aria-label="Choose A4 page background color">
              <output id="frameBackgroundValue">#FFFFFF</output>
            </label>
            <div class="frame-editor-controls">
              <label class="frame-range-label" for="frameZoom"><span>Zoom</span><output id="frameZoomValue">100%</output></label>
              <input id="frameZoom" type="range" min="100" max="250" step="1" value="100" disabled>
              <label class="frame-range-label" for="frameHorizontal"><span>Horizontal position</span><output id="frameHorizontalValue">0%</output></label>
              <input id="frameHorizontal" type="range" min="-50" max="50" step="1" value="0" disabled>
              <label class="frame-range-label" for="frameVertical"><span>Vertical position</span><output id="frameVerticalValue">0%</output></label>
              <input id="frameVertical" type="range" min="-50" max="50" step="1" value="0" disabled>
              <div class="frame-editor-actions">
                <button class="outline-button" id="frameCropButton" type="button" disabled>Crop</button>
                <button class="outline-button" id="frameResetButton" type="button" disabled>Reset</button>
                <button class="primary-button" id="framePreviewButton" type="button" disabled>Preview &amp; download <span>→</span></button>
              </div>
            </div>
            <p class="frame-studio-status" id="frameStudioStatus" role="status" aria-live="polite">Select a frame to start.</p>
          </section>
        </div>
        <dialog class="preview-dialog frame-preview-dialog" id="framePreviewDialog" aria-labelledby="framePreviewTitle">
          <div class="preview-dialog-heading">
            <div><h2 id="framePreviewTitle">Framed photo preview</h2><p id="framePreviewInfo"></p></div>
            <button class="preview-close" id="framePreviewClose" type="button" aria-label="Close preview">×</button>
          </div>
          <img class="frame-preview-image" id="framePreviewImage" alt="Framed photo preview">
          <div class="preview-dialog-actions">
            <span class="frame-export-note">A4 PNG · 2480 × 3508 px · 300 DPI</span>
            <button class="primary-button" id="framePreviewDownload" type="button">Download high-quality PNG <span>↓</span></button>
          </div>
        </dialog>
      </section>
      <dialog class="preview-dialog crop-dialog" id="cropDialog" aria-labelledby="cropDialogTitle">
        <div class="preview-dialog-heading">
          <div><h2 id="cropDialogTitle">Crop photo</h2><p id="cropDialogInfo">Drag the photo or use the controls to adjust its position.</p></div>
          <button class="preview-close" id="closeCropBtn" type="button" aria-label="Close crop editor">×</button>
        </div>
        <div class="crop-workspace">
          <canvas id="cropCanvas" aria-label="Photo crop preview"></canvas>
        </div>
        <div class="crop-controls">
          <label for="cropZoomInput"><span>Zoom</span><input id="cropZoomInput" type="range" min="100" max="250" value="100"></label>
          <label for="cropXInput"><span>Horizontal</span><input id="cropXInput" type="range" min="-50" max="50" value="0"></label>
          <label for="cropYInput"><span>Vertical</span><input id="cropYInput" type="range" min="-50" max="50" value="0"></label>
        </div>
        <div class="preview-dialog-actions">
          <button class="outline-button" id="resetCropBtn" type="button">Reset</button>
          <button class="primary-button" id="applyCropBtn" type="button">Apply crop <span>✓</span></button>
        </div>
      </dialog>
      <dialog class="preview-dialog single-preview-dialog" id="singlePreviewDialog" aria-labelledby="singlePreviewTitle">
        <div class="preview-dialog-heading">
          <div><h2 id="singlePreviewTitle">A4 photo preview</h2><p id="singlePreviewInfo"></p></div>
          <button class="preview-close" id="closeSinglePreviewBtn" type="button" aria-label="Close preview">×</button>
        </div>
        <img class="single-preview-image" id="singlePreviewImage" alt="A4 photo preview">
        <div class="preview-dialog-actions">
          <label class="quality-download-label" for="singlePreviewQuality">
            Quality
            <select id="singlePreviewQuality" class="select-field">
              <option value="300">High quality · 300 DPI</option>
              <option value="150">Standard · 150 DPI</option>
            </select>
          </label>
          <button class="primary-button" id="singlePreviewDownloadBtn" type="button">Download A4 PNG <span>↓</span></button>
          <button class="outline-button" id="singlePreviewPrintBtn" type="button">Print A4 photo</button>
        </div>
      </dialog>
      <section class="assistant-panel" id="assistantPanel" aria-label="Editor assistant" hidden>
        <div class="assistant-heading">
          <div><strong>BAJIGAR Assistant</strong><small>Attach a photo; edits stay on this device</small></div>
          <div class="assistant-heading-actions">
            <button class="assistant-guide-button" id="assistantPhotoBtn" type="button" aria-label="Choose a photo to edit">Photo</button>
            <button class="assistant-guide-button" id="assistantGuideBtn" type="button" aria-label="Open step-by-step guide">Guide</button>
            <button class="assistant-close" id="assistantCloseBtn" type="button" aria-label="Close assistant">×</button>
          </div>
        </div>
        <div class="assistant-messages" id="assistantMessages" role="log" aria-live="polite">
        <aside class="guide-panel" id="guidePanel" aria-label="Assistant guide preview" aria-live="polite" hidden>
          <div class="guide-heading">
            <div><span class="eyebrow">ASSISTANT GUIDE PREVIEW</span><h2 id="guideTitle"></h2></div>
            <button class="guide-close" id="guideCloseBtn" type="button" aria-label="Close guide preview">×</button>
          </div>
          <div class="guide-progress" id="guideProgress" aria-label="Guide progress"></div>
          <div class="guide-example" id="guideExample" hidden>
            <img src="/demo-photo.jpeg" alt="Sample photo shown only in the assistant guide preview">
            <div><strong>Guide-only sample</strong><small>Your editor and photo stay unchanged</small></div>
          </div>
          <div class="guide-live-output" id="guideLiveOutput" hidden>
            <canvas id="guideCanvas" aria-label="Preview shown inside the assistant chat"></canvas>
            <span id="guideOutputLabel">Guide preview</span>
          </div>
          <p class="guide-description" id="guideDescription"></p>
          <div class="guide-actions">
            <button class="guide-skip" id="guideSkipBtn" type="button">Close preview</button>
            <div><button class="guide-back" id="guideBackBtn" type="button">Back</button><button class="primary-button guide-next" id="guideNextBtn" type="button">Next step <span aria-hidden="true">→</span></button></div>
          </div>
        </aside>
        </div>
        <form class="assistant-form" id="assistantForm">
          <input id="assistantImageInput" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden>
          <button class="assistant-attach-button" id="assistantAttachBtn" type="button" aria-label="Attach a photo" title="Attach a photo">＋ Photo</button>
          <label class="visually-hidden" for="assistantInput">Ask the editor assistant</label>
          <input id="assistantInput" type="text" maxlength="1000" placeholder="Describe an edit for your photo…" autocomplete="off">
          <button class="primary-button" type="submit" aria-label="Send message">Send</button>
        </form>
      </section>
      <button class="assistant-launcher" id="assistantLauncher" type="button" aria-controls="assistantPanel" aria-expanded="false">✦ Assistant</button>
      <footer class="page-footer"><span>BAJIGAR Editor</span><span>Made for photos that make the right impression.</span><a class="instagram-link" href="https://www.instagram.com/_CODE_WITH_BAJIGAR_/" target="_blank" rel="noreferrer">@_CODE_WITH_BAJIGAR_ <span aria-hidden="true">↗</span></a></footer>
    </section>
  </main>
`;

const photoInput = document.querySelector("#photoInput");
const backgroundInput = document.querySelector("#backgroundInput");
const dropZone = document.querySelector("#dropZone");
const uploadEmpty = document.querySelector("#uploadEmpty");
const photoCanvas = document.querySelector("#photoCanvas");
const statusBox = document.querySelector("#statusBox");
const statusText = document.querySelector("#statusText");
const removeBgBtn = document.querySelector("#removeBgBtn");
const removeButtonText = document.querySelector("#removeButtonText");
const previewPhotoBtn = document.querySelector("#previewPhotoBtn");
const downloadBtn = document.querySelector("#singlePreviewDownloadBtn");
const singlePreviewDialog = document.querySelector("#singlePreviewDialog");
const singlePreviewImage = document.querySelector("#singlePreviewImage");
const flipHorizontalBtn = document.querySelector("#flipHorizontalBtn");
const flipVerticalBtn = document.querySelector("#flipVerticalBtn");
const centerBtn = document.querySelector("#centerBtn");
const portraitOrientationBtn = document.querySelector("#portraitOrientationBtn");
const landscapeOrientationBtn = document.querySelector("#landscapeOrientationBtn");
const editInputs = [
  document.querySelector("#zoomInput"),
  document.querySelector("#horizontalInput"),
  document.querySelector("#verticalInput"),
  document.querySelector("#rotationInput"),
  document.querySelector("#brightnessInput"),
  document.querySelector("#contrastInput"),
  document.querySelector("#saturationInput"),
];
const editButtons = [flipHorizontalBtn, flipVerticalBtn, centerBtn];

const state = {
  file: null,
  original: null,
  foreground: null,
  background: null,
  backgroundPreset: null,
  backgroundColor: "#f5f7fa",
  zoom: 1,
  horizontal: 0,
  vertical: 0,
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  orientation: "portrait",
  coverMode: false,
  size: A4_SIZES.portrait,
  uploadVersion: 0,
  isProcessing: false,
};
let invalidateBulkSheets = () => {};
let backgroundLoadVersion = 0;
let activeBackgroundCategory = "All";

const pxFromMm = (mm, dpi = DPI) => Math.round((mm / MM_PER_INCH) * dpi);

function setStatus(message, kind = "info") {
  statusText.textContent = message;
  statusBox.classList.toggle("is-error", kind === "error");
  statusBox.classList.toggle("is-success", kind === "success");
}

function showToast(message) {
  let toast = document.querySelector("#toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.classList.add("toast-visible");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("toast-visible"), 2800);
}

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This image could not be opened. Try another image file."));
    };
    image.src = url;
  });
}

function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This background photo could not be opened."));
    image.src = url;
  });
}

function getPublicHttpsImageUrl(value) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Paste a valid HTTPS image URL.");
  }
  const isGoogleHost = url.hostname === "google.com" || url.hostname.endsWith(".google.com");
  if (isGoogleHost && url.pathname === "/search"
    && (url.searchParams.get("udm") === "2" || url.searchParams.get("tbm") === "isch")) {
    throw new Error("This is a Google Images search page, not an image. Open the chosen image, copy its image address, and paste that URL.");
  }
  if (isGoogleHost && url.pathname === "/imgres") {
    const imageUrl = url.searchParams.get("imgurl");
    if (!imageUrl) throw new Error("This Google Images result does not include a direct image URL.");
    try {
      url = new URL(imageUrl);
    } catch {
      throw new Error("This Google Images result does not include a valid image URL.");
    }
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Use a public HTTPS image URL without a username or password.");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const parts = hostname.split(".");
  const isIpv4 = parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
  if (isIpv4) {
    const [first, second] = parts.map(Number);
    const isPrivateIpv4 = first === 0 || first === 10 || first === 127
      || (first === 169 && second === 254)
      || (first === 172 && second >= 16 && second <= 31)
      || (first === 192 && second === 168)
      || first >= 224;
    if (isPrivateIpv4) throw new Error("Use a public internet image URL.");
  }
  const isLocalHost = hostname === "localhost" || /\.(localhost|local|internal|test)$/.test(hostname);
  const isLocalIpv6 = hostname === "::" || hostname === "::1" || hostname.startsWith("fc")
    || hostname.startsWith("fd") || hostname.startsWith("fe80:") || hostname.startsWith("::ffff:");
  if (isLocalHost || isLocalIpv6) throw new Error("Use a public internet image URL.");
  return url.href;
}

async function fetchRemoteImage(url) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 25000);
  try {
    let response;
    try {
      response = await fetch("/api/background-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("The image download timed out. Try again or upload the image instead.");
      }
      throw new Error("The local image-import service is unavailable. Restart the app and try again.");
    }

    if (!response.ok) {
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error("The image-import service returned an unreadable error.");
      }
      throw new Error(typeof payload.error === "string" ? payload.error : "The internet image could not be downloaded.");
    }

    const mimeType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!REMOTE_IMAGE_EXTENSIONS.has(mimeType)) throw new Error("That link did not return a JPG, PNG or WebP image.");
    const blob = await response.blob();
    if (blob.size > MAX_FILE_SIZE) throw new Error("Background images must be 20 MB or smaller.");
    if (blob.size === 0) throw new Error("The image link returned an empty file.");
    return new Blob([blob], { type: mimeType });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function getBulkPhotoSize() {
  const selected = document.querySelector("#bulkPhotoSize").value;
  if (selected !== "custom") {
    const preset = PHOTO_SIZES[selected];
    if (preset) return preset;
    throw new Error("Choose a valid photo size for the A4 sheets.");
  }
  const width = Number(document.querySelector("#bulkCustomWidth").value);
  const height = Number(document.querySelector("#bulkCustomHeight").value);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 10 || height < 10 || width > 100 || height > 100) {
    throw new Error("Custom A4 photo dimensions must be between 10 mm and 100 mm.");
  }
  return { width, height, label: `Custom · ${width} × ${height} mm` };
}

function updateDimensionBadge() {
  const badge = document.querySelector("#dimensionBadge");
  badge.textContent = `${state.size.width} × ${state.size.height} mm`;
  badge.hidden = false;
}

function setPageOrientation(orientation) {
  state.orientation = orientation;
  state.size = A4_SIZES[orientation];
  const isPortrait = orientation === "portrait";
  portraitOrientationBtn.classList.toggle("is-active", isPortrait);
  portraitOrientationBtn.setAttribute("aria-pressed", String(isPortrait));
  landscapeOrientationBtn.classList.toggle("is-active", !isPortrait);
  landscapeOrientationBtn.setAttribute("aria-pressed", String(!isPortrait));
  dropZone.classList.toggle("is-landscape", !isPortrait);
  renderPhoto();
  if (state.original) setStatus(`${state.size.label} selected.`, "success");
}

function drawCover(context, image, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function renderPhoto() {
  if (!state.original) return;
  const { width, height } = state.size;
  const targetWidth = pxFromMm(width, DPI);
  const targetHeight = pxFromMm(height, DPI);
  photoCanvas.width = targetWidth;
  photoCanvas.height = targetHeight;
  const context = photoCanvas.getContext("2d", { alpha: false });
  if (!context) {
    setStatus("Your browser could not create the photo canvas.", "error");
    return;
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  if (state.background) {
    drawCover(context, state.background, targetWidth, targetHeight);
  } else {
    context.fillStyle = state.backgroundColor;
    context.fillRect(0, 0, targetWidth, targetHeight);
  }

  const subject = state.foreground || state.original;
  const radians = (state.rotation * Math.PI) / 180;
  const rotatedWidth = Math.abs(subject.naturalWidth * Math.cos(radians)) + Math.abs(subject.naturalHeight * Math.sin(radians));
  const rotatedHeight = Math.abs(subject.naturalWidth * Math.sin(radians)) + Math.abs(subject.naturalHeight * Math.cos(radians));
  const scaleMethod = state.coverMode ? Math.max : Math.min;
  const scale = scaleMethod(targetWidth / rotatedWidth, targetHeight / rotatedHeight) * state.zoom;
  context.save();
  context.filter = `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturation}%)`;
  context.translate(
    targetWidth / 2 + (state.horizontal / 100) * targetWidth,
    targetHeight / 2 + (state.vertical / 100) * targetHeight,
  );
  context.rotate(radians);
  context.scale(
    (state.flipHorizontal ? -1 : 1) * scale,
    (state.flipVertical ? -1 : 1) * scale,
  );
  context.drawImage(subject, -subject.naturalWidth / 2, -subject.naturalHeight / 2);
  context.restore();
  photoCanvas.hidden = false;
  uploadEmpty.hidden = true;
  dropZone.classList.add("has-photo");
  dropZone.classList.toggle("is-landscape", state.orientation === "landscape");
  updateDimensionBadge();
}

function setPhotoControlValue(inputSelector, outputSelector, value, label) {
  document.querySelector(inputSelector).value = String(value);
  document.querySelector(outputSelector).textContent = label;
}

let photoDrag = null;
let photoPinch = null;
const photoPointers = new Map();
function setPhotoZoom(percent) {
  const control = document.querySelector("#zoomInput");
  const nextValue = Math.max(Number(control.min), Math.min(Number(control.max), Math.round(percent)));
  state.zoom = nextValue / 100;
  setPhotoControlValue("#zoomInput", "#zoomValue", nextValue, `${nextValue}%`);
  renderPhoto();
}

photoCanvas.addEventListener("pointerdown", (event) => {
  if (!state.original || (event.pointerType === "mouse" && event.button !== 0)) return;
  photoPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  photoCanvas.setPointerCapture(event.pointerId);
  if (photoPointers.size === 1) {
    photoDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      horizontal: state.horizontal,
      vertical: state.vertical,
    };
    photoCanvas.classList.add("is-dragging");
  } else if (photoPointers.size === 2) {
    photoDrag = null;
    const [first, second] = [...photoPointers.values()];
    photoPinch = {
      distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
      zoom: state.zoom,
    };
    photoCanvas.classList.remove("is-dragging");
  }
  event.preventDefault();
});
photoCanvas.addEventListener("pointermove", (event) => {
  if (!photoPointers.has(event.pointerId)) return;
  photoPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (photoPointers.size > 1 && photoPinch) {
    const [first, second] = [...photoPointers.values()];
    const distance = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y));
    setPhotoZoom(photoPinch.zoom * distance / photoPinch.distance * 100);
    return;
  }
  if (!photoDrag || event.pointerId !== photoDrag.pointerId) return;
  const bounds = photoCanvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  state.horizontal = Math.max(-30, Math.min(30, photoDrag.horizontal + ((event.clientX - photoDrag.startX) / bounds.width) * 100));
  state.vertical = Math.max(-30, Math.min(30, photoDrag.vertical + ((event.clientY - photoDrag.startY) / bounds.height) * 100));
  document.querySelector("#horizontalInput").value = String(Math.round(state.horizontal));
  document.querySelector("#verticalInput").value = String(Math.round(state.vertical));
  state.horizontal = Number(document.querySelector("#horizontalInput").value);
  state.vertical = Number(document.querySelector("#verticalInput").value);
  setPositionValue("#horizontalValue", state.horizontal);
  setPositionValue("#verticalValue", state.vertical);
  renderPhoto();
});
function finishPhotoDrag(event) {
  if (!photoPointers.has(event.pointerId)) return;
  photoPointers.delete(event.pointerId);
  photoPinch = null;
  photoCanvas.classList.remove("is-dragging");
  const remaining = [...photoPointers.entries()][0];
  if (remaining) {
    const [pointerId, point] = remaining;
    photoDrag = {
      pointerId,
      startX: point.x,
      startY: point.y,
      horizontal: state.horizontal,
      vertical: state.vertical,
    };
    photoCanvas.classList.add("is-dragging");
  } else {
    photoDrag = null;
  }
}
photoCanvas.addEventListener("pointerup", finishPhotoDrag);
photoCanvas.addEventListener("pointercancel", finishPhotoDrag);
photoCanvas.addEventListener("lostpointercapture", finishPhotoDrag);
photoCanvas.addEventListener("wheel", (event) => {
  if (!state.original) return;
  event.preventDefault();
  const control = document.querySelector("#zoomInput");
  setPhotoZoom(Number(control.value) + (event.deltaY < 0 ? 5 : -5));
}, { passive: false });

function resetPhotoEdits() {
  state.zoom = 1;
  state.coverMode = false;
  state.horizontal = 0;
  state.vertical = 0;
  state.rotation = 0;
  state.flipHorizontal = false;
  state.flipVertical = false;
  state.brightness = 100;
  state.contrast = 100;
  state.saturation = 100;

  [
    ["#zoomInput", "#zoomValue", "100", "100%"],
    ["#horizontalInput", "#horizontalValue", "0", "Center"],
    ["#verticalInput", "#verticalValue", "0", "Center"],
    ["#rotationInput", "#rotationValue", "0", "0°"],
    ["#brightnessInput", "#brightnessValue", "100", "100%"],
    ["#contrastInput", "#contrastValue", "100", "100%"],
    ["#saturationInput", "#saturationValue", "100", "100%"],
  ].forEach(([inputSelector, outputSelector, value, label]) => {
    document.querySelector(inputSelector).value = value;
    document.querySelector(outputSelector).textContent = label;
  });
  flipHorizontalBtn.setAttribute("aria-pressed", "false");
  flipVerticalBtn.setAttribute("aria-pressed", "false");
}

function setPhotoFile(file) {
  if (!file) return Promise.resolve();
  const extension = file.name.split(".").pop()?.toLowerCase();
  const allowedExtensions = ["jpg", "jpeg", "png", "webp"];
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedExtensions.includes(extension) || (file.type && !allowedTypes.includes(file.type))) {
    setStatus("Choose a JPG, JPEG, PNG or WEBP image.", "error");
    return Promise.reject(new Error("Choose a JPG, JPEG, PNG or WEBP image."));
  }
  if (file.size > MAX_FILE_SIZE) {
    setStatus("This photo is larger than 20 MB. Choose a smaller image.", "error");
    return Promise.reject(new Error("This photo is larger than 20 MB."));
  }
  if (file.size === 0) {
    setStatus("That file is empty. Choose another image.", "error");
    return Promise.reject(new Error("That file is empty."));
  }

  backgroundLoadVersion += 1;
  const uploadVersion = ++state.uploadVersion;
  return loadImage(file).then((image) => {
    if (uploadVersion !== state.uploadVersion) return;
    state.file = file;
    state.original = image;
    state.foreground = null;
    if (!state.backgroundPreset) state.background = null;
    resetPhotoEdits();
    document.querySelector("#replacePhotoBtn").hidden = false;
    document.querySelector("#photoInfo").innerHTML = `<span class="info-dot"></span><span>${image.naturalWidth} × ${image.naturalHeight} px</span>`;
    document.querySelector("#dimensionBadge").hidden = false;
    removeBgBtn.disabled = state.isProcessing;
    removeButtonText.textContent = "Remove Background";
    downloadBtn.disabled = false;
    previewPhotoBtn.disabled = false;
    document.querySelector("#cropPhotoBtn").disabled = false;
    document.querySelector("#autoFixBtn").disabled = false;
    document.querySelector("#enhancePhotoBtn").disabled = false;
    editInputs.forEach((input) => { input.disabled = false; });
    editButtons.forEach((button) => { button.disabled = false; });
    renderPhoto();
    const selectedPreset = BACKGROUND_PRESETS.find((preset) => preset.id === state.backgroundPreset);
    setStatus(selectedPreset
      ? `Photo loaded. Remove its original background to place it over ${selectedPreset.name}.`
      : "Photo loaded. You can edit or remove its background.", "success");
    photoInput.value = "";
  }).catch((error) => {
    setStatus(error.message, "error");
  });
}

async function loadAssistantPhoto(file) {
  selectStudioMode("single");
  await setPhotoFile(file);
  if (state.file !== file || !state.original) {
    throw new Error(statusText.textContent || "The photo could not be loaded.");
  }
}

function setBackgroundColor(color) {
  backgroundLoadVersion += 1;
  state.backgroundColor = color;
  state.background = null;
  state.backgroundPreset = null;
  updateBackgroundPresetSelection();
  document.querySelector("#customColor").value = color;
  document.querySelector("#colorValue").textContent = color.toUpperCase();
  updateBackgroundColorSelection(color);
  renderPhoto();
  invalidateBulkSheets();
  if (state.original && !state.foreground) {
    setStatus("Background color set. Remove the original background to apply it behind the subject.");
  }
}

function updateBackgroundColorSelection(color) {
  document.querySelectorAll(".swatch").forEach((swatch) => {
    const selected = Boolean(color) && swatch.dataset.color.toLowerCase() === color.toLowerCase();
    swatch.classList.toggle("selected", selected);
    swatch.setAttribute("aria-pressed", String(selected));
  });
}

async function applyAssistantPhotoPrompt(rawPrompt) {
  const prompt = rawPrompt.toLowerCase();
  const hasWords = (words) => words.some((word) => prompt.includes(word));
  const colorOptions = [
    { words: ["light blue", "आसमानी"], color: "#dcecff" },
    { words: ["white", "सफेद"], color: "#ffffff" },
    { words: ["blue", "नीला"], color: "#2563eb" },
    { words: ["red", "लाल"], color: "#e5484d" },
    { words: ["gray", "grey", "ग्रे"], color: "#e5e7eb" },
    { words: ["black", "काला"], color: "#171b24" },
  ];
  const color = colorOptions.find(({ words }) => words.some((word) => prompt.includes(word)));
  const asksForBackground = hasWords(["background", "बैकग्राउंड", "पृष्ठभूमि"]);
  const asksForAutoEdit = hasWords(["auto edit", "auto", "balance", "fix", "बेहतर", "सुधार", "ऑटो"]);
  const asksForEnhance = hasWords(["enhance", "improve", "sharpen", "sharp", "clear"]);
  const asksForBackgroundRemoval = hasWords(["remove background", "erase background", "background remove", "हटाओ", "हटाना", "मिटाओ"])
    && asksForBackground;
  const asksForCrop = hasWords(["crop", "काटकर"]);
  const asksForRotation = hasWords(["rotate", "rotation", "घुमाओ"]);
  const asksForFlip = hasWords(["flip", "mirror", "उल्टा"]);
  const asksForBrightness = hasWords(["brightness", "bright", "brighter", "brighten", "darker", "darken", "dim", "रोशनी", "उजाला"]);
  const asksForContrast = hasWords(["contrast", "कंट्रास्ट"]);
  const asksForSaturation = hasWords(["saturation", "saturate", "vibrant", "vivid", "desaturate"]);
  const asksForColor = color && asksForBackground;

  if (!asksForAutoEdit && !asksForEnhance && !asksForBackgroundRemoval && !asksForColor
    && !asksForCrop && !asksForRotation && !asksForFlip
    && !asksForBrightness && !asksForContrast && !asksForSaturation) return null;

  selectStudioMode("single");
  if (!state.original) return "Pehle Assistant ke ＋ button se photo attach karein, phir edit prompt bhejein.";

  if (asksForBackgroundRemoval) {
    if (asksForColor) setBackgroundColor(color.color);
    await handleRemoveBackground();
    return statusText.textContent;
  }
  if (asksForColor) {
    setBackgroundColor(color.color);
    return `Background color ${color.color.toUpperCase()} set kar diya. Background ko replace karne ke liye “remove background” bhi bol sakte hain.`;
  }
  if (asksForAutoEdit) {
    document.querySelector("#autoFixBtn").click();
    return statusText.textContent;
  }
  if (asksForEnhance) {
    document.querySelector("#enhancePhotoBtn").click();
    return statusText.textContent;
  }
  if (asksForCrop) {
    document.querySelector("#cropPhotoBtn").click();
    return "Crop tool khol diya. Crop adjust karke Apply crop dabayein.";
  }
  if (asksForRotation) {
    const direction = hasWords(["left", "anticlockwise", "बाएं", "बाईं"]) ? -1 : 1;
    const requestedDegrees = Number(prompt.match(/\b(90|180|270)\b/)?.[1] || 90);
    state.rotation = ((state.rotation + direction * requestedDegrees + 180) % 360 + 360) % 360 - 180;
    setPhotoControlValue("#rotationInput", "#rotationValue", state.rotation, `${state.rotation}°`);
    renderPhoto();
    setStatus(`Photo ${requestedDegrees}° rotate kar di.`, "success");
    return statusText.textContent;
  }
  if (asksForFlip) {
    const vertical = hasWords(["vertical", "upside down", "ऊपर"]);
    const button = vertical ? flipVerticalBtn : flipHorizontalBtn;
    button.click();
    setStatus(`Photo ${vertical ? "vertically" : "horizontally"} flip kar di.`, "success");
    return statusText.textContent;
  }

  const setting = asksForBrightness ? "brightness" : asksForContrast ? "contrast" : "saturation";
  const selector = `#${setting}Input`;
  const control = document.querySelector(selector);
  const currentValue = Number(control.value);
  const changeBy = prompt.match(/\bby\s+(\d{1,3})\s*(?:%|percent)?/);
  const requestedValue = prompt.match(/\b(?:to|at|set(?:\s+it)?\s+to)\s*(\d{1,3})\s*(?:%|percent)?/);
  const percentValue = prompt.match(/\b(\d{1,3})\s*(?:%|percent(?:age)?|प्रतिशत)/);
  const namedValue = prompt.match(new RegExp(`${setting}\\D{0,12}(\\d{1,3})\\b`, "i"));
  const number = requestedValue || percentValue || namedValue;
  let nextValue;
  if (changeBy) {
    const direction = hasWords(["darker", "darken", "decrease", "lower", "less", "कम"]) ? -1 : 1;
    nextValue = currentValue + direction * Number(changeBy[1]);
  } else if (number) {
    nextValue = Number(number[1]);
  } else {
    const decrease = hasWords(["darker", "darken", "dim", "decrease", "lower", "less", "desaturate", "कम"]);
    const step = setting === "brightness" ? 15 : 12;
    nextValue = currentValue + (decrease ? -step : step);
  }
  nextValue = Math.max(Number(control.min), Math.min(Number(control.max), Math.round(nextValue)));
  state[setting] = nextValue;
  setPhotoControlValue(selector, `#${setting}Value`, nextValue, `${nextValue}%`);
  renderPhoto();
  setStatus(`${setting[0].toUpperCase()}${setting.slice(1)} ${nextValue}% par set kar diya.`, "success");
  return statusText.textContent;
}

function updateBackgroundPresetSelection() {
  document.querySelectorAll(".background-preset-button").forEach((button) => {
    const selected = button.dataset.backgroundPreset === state.backgroundPreset;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function renderBackgroundPresets() {
  const container = document.querySelector("#backgroundPresets");
  container.replaceChildren();
  const presets = BACKGROUND_PRESETS.filter((preset) => (
    activeBackgroundCategory === "All" || preset.category === activeBackgroundCategory
  ));

  presets.forEach((preset) => {
    const card = document.createElement("article");
    card.className = "background-preset-card";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "background-preset-button";
    button.dataset.backgroundPreset = preset.id;
    button.setAttribute("aria-label", `Apply ${preset.name} photo background`);
    button.setAttribute("aria-pressed", String(state.backgroundPreset === preset.id));
    button.addEventListener("click", () => { void applyBackgroundPreset(preset); });

    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";

    const title = document.createElement("span");
    title.className = "background-preset-name";
    title.textContent = preset.name;

    image.addEventListener("error", () => {
      button.disabled = true;
      button.classList.add("is-unavailable");
      image.hidden = true;
      title.textContent = `${preset.name} · Preview unavailable`;
    }, { once: true });
    image.src = preset.preview;

    const category = document.createElement("small");
    category.textContent = preset.category;
    button.append(image, title, category);

    const source = document.createElement("a");
    source.className = "background-source-link";
    source.href = preset.source;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.textContent = "Pexels source";

    card.append(button, source);
    container.append(card);
  });
}

function buildBackgroundGallery() {
  const filterRow = document.querySelector("#backgroundFilters");
  BACKGROUND_CATEGORIES.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "background-filter-button";
    button.textContent = category;
    button.setAttribute("aria-pressed", String(category === activeBackgroundCategory));
    button.addEventListener("click", () => {
      activeBackgroundCategory = category;
      filterRow.querySelectorAll(".background-filter-button").forEach((filter) => {
        const selected = filter.textContent === activeBackgroundCategory;
        filter.classList.toggle("is-active", selected);
        filter.setAttribute("aria-pressed", String(selected));
      });
      renderBackgroundPresets();
    });
    if (category === activeBackgroundCategory) button.classList.add("is-active");
    filterRow.append(button);
  });
  renderBackgroundPresets();
}

async function applyBackgroundPreset(preset) {
  const requestVersion = ++backgroundLoadVersion;
  try {
    const image = await loadImageFromUrl(preset.image);
    if (requestVersion !== backgroundLoadVersion) return;
    state.background = image;
    state.backgroundPreset = preset.id;
    updateBackgroundColorSelection(null);
    updateBackgroundPresetSelection();
    renderPhoto();
    invalidateBulkSheets();
    setStatus(state.foreground
      ? `${preset.name} background applied.`
      : state.original
        ? `${preset.name} selected. Remove the original background to show your photo in this scene.`
        : `${preset.name} selected. Upload a photo, then remove its background to place it in this scene.`,
    "success");
  } catch (error) {
    if (requestVersion !== backgroundLoadVersion) return;
    const detail = error instanceof Error ? error.message : "The preset could not be loaded.";
    setStatus(`Could not load the ${preset.name} background: ${detail}`, "error");
  }
}

function buildColorSwatches() {
  const container = document.querySelector("#colorSwatches");
  COLORS.forEach((color) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.style.backgroundColor = color;
    button.dataset.color = color;
    button.setAttribute("aria-label", `Set ${color} background`);
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => setBackgroundColor(color));
    container.append(button);
  });
  setBackgroundColor("#f5f7fa");
}

async function handleRemoveBackground() {
  if (!state.file || !state.original || removeBgBtn.disabled) return;
  if (state.foreground) {
    setStatus("The background is already removed. Change colors or export your photo.", "success");
    return;
  }

  const uploadVersion = state.uploadVersion;
  const file = state.file;
  state.isProcessing = true;
  removeBgBtn.disabled = true;
  removeBgBtn.classList.add("is-processing");
  removeButtonText.textContent = "Preparing AI…";
  statusBox.classList.add("is-processing");
  setStatus("Loading the AI model. The first run may take a little longer.");
  try {
    const result = await removeBackground(file, {
      model: "isnet",
      output: { format: "image/png" },
      progress: (key, current, total) => {
        if (uploadVersion !== state.uploadVersion) return;
        if (total > 0) {
          const percent = Math.min(100, Math.round((current / total) * 100));
          setStatus(`Loading AI resources… ${percent}%`);
          removeButtonText.textContent = `Loading AI · ${percent}%`;
        } else if (key) {
          setStatus(`Preparing ${key}…`);
        }
      },
    });
    const foreground = await loadImage(result);
    if (uploadVersion !== state.uploadVersion) return;
    state.foreground = foreground;
    renderPhoto();
    setStatus("Background removed. Pick a color or image to finish your photo.", "success");
    if (state.foreground) removeButtonText.textContent = "Background removed";
    showToast("Background removed successfully.");
  } catch (error) {
    if (uploadVersion !== state.uploadVersion) return;
    const detail = error instanceof Error ? error.message : "The AI service could not process this image.";
    setStatus(`Background removal failed: ${detail}`, "error");
    removeButtonText.textContent = "Try background removal again";
  } finally {
    state.isProcessing = false;
    removeBgBtn.disabled = Boolean(state.foreground);
    removeBgBtn.classList.remove("is-processing");
    statusBox.classList.remove("is-processing");
  }
}

function downloadCanvas(canvas, filename, dpi = DPI) {
  canvas.toBlob(async (blob) => {
    if (!blob) {
      setStatus("The PNG could not be created. Please try again.", "error");
      return;
    }
    try {
      const printReadyBlob = await addDpiMetadata(blob, dpi);
      const url = URL.createObjectURL(printReadyBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`${filename} downloaded.`);
    } catch (error) {
      setStatus(error.message, "error");
    }
  }, "image/png");
}

async function addDpiMetadata(blob, dpi) {
  const png = new Uint8Array(await blob.arrayBuffer());
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!signature.every((byte, index) => png[index] === byte)) {
    throw new Error("The generated image was not a valid PNG.");
  }
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  if (String.fromCharCode(...png.subarray(12, 16)) !== "IHDR") {
    throw new Error("The generated PNG is missing its image header.");
  }
  const insertAt = 8 + 12 + view.getUint32(8);
  const physicalResolution = new Uint8Array(21);
  const resolutionView = new DataView(physicalResolution.buffer);
  resolutionView.setUint32(0, 9);
  physicalResolution.set([112, 72, 89, 115], 4);
  resolutionView.setUint32(8, Math.round(dpi / 0.0254));
  resolutionView.setUint32(12, Math.round(dpi / 0.0254));
  physicalResolution[16] = 1;
  resolutionView.setUint32(17, crc32(physicalResolution.subarray(4, 17)));
  const output = new Uint8Array(png.length + physicalResolution.length);
  output.set(png.subarray(0, insertAt));
  output.set(physicalResolution, insertAt);
  output.set(png.subarray(insertAt), insertAt + physicalResolution.length);
  return new Blob([output], { type: "image/png" });
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function setPositionValue(outputId, value) {
  document.querySelector(outputId).textContent = value === 0 ? "Center" : `${value > 0 ? "+" : ""}${value}%`;
}

buildColorSwatches();
buildBackgroundGallery();

document.querySelector("#picturePickerBtn").addEventListener("click", () => photoInput.click());
document.querySelector("#browseBtn").addEventListener("click", () => photoInput.click());
document.querySelector("#replacePhotoBtn").addEventListener("click", () => photoInput.click());
dropZone.addEventListener("click", (event) => {
  if (event.target.closest("button")) return;
  if (!state.original) photoInput.click();
});
dropZone.addEventListener("keydown", (event) => {
  if (!state.original && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    photoInput.click();
  }
});
photoInput.addEventListener("change", (event) => {
  setPhotoFile(event.target.files[0]);
  event.target.value = "";
});
dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});
dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("is-dragging");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
  setPhotoFile(event.dataTransfer.files[0]);
});

removeBgBtn.addEventListener("click", handleRemoveBackground);
document.querySelector("#backgroundUploadBtn").addEventListener("click", () => backgroundInput.click());
backgroundInput.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  backgroundInput.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    setStatus("Choose a valid image for your background.", "error");
    return;
  }
  if (file.size > MAX_FILE_SIZE) {
    setStatus("Background images must be 20 MB or smaller.", "error");
    return;
  }
  const requestVersion = ++backgroundLoadVersion;
  try {
    const image = await loadImage(file);
    if (requestVersion !== backgroundLoadVersion) return;
    state.background = image;
    state.backgroundPreset = null;
    updateBackgroundColorSelection(null);
    updateBackgroundPresetSelection();
    renderPhoto();
    invalidateBulkSheets();
    setStatus(state.foreground
      ? "Custom background image applied."
      : "Custom background selected. Remove the original background to reveal it behind the subject.");
  } catch (error) {
    setStatus(error.message, "error");
  }
});

const backgroundUrlForm = document.querySelector("#backgroundUrlForm");
const backgroundUrlInput = document.querySelector("#backgroundUrlInput");
const backgroundUrlButton = document.querySelector("#backgroundUrlButton");
backgroundUrlForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const rawUrl = backgroundUrlInput.value.trim();
  if (!rawUrl) {
    setStatus("Paste a direct HTTPS image URL first.", "error");
    return;
  }

  let url;
  try {
    url = getPublicHttpsImageUrl(rawUrl);
  } catch (error) {
    setStatus(error.message, "error");
    return;
  }

  const requestVersion = ++backgroundLoadVersion;
  backgroundUrlInput.disabled = true;
  backgroundUrlButton.disabled = true;
  backgroundUrlButton.textContent = "Loading…";
  try {
    const blob = await fetchRemoteImage(url);
    const image = await loadImage(blob);
    if (requestVersion !== backgroundLoadVersion) return;
    state.background = image;
    state.backgroundPreset = null;
    updateBackgroundColorSelection(null);
    updateBackgroundPresetSelection();
    renderPhoto();
    invalidateBulkSheets();
    backgroundUrlInput.value = "";
    setStatus(state.foreground
      ? "Internet background applied."
      : state.original
        ? "Internet background selected. Remove the original background to reveal it behind your photo."
        : "Internet background selected. Upload a photo and remove its background to use this scene.",
    "success");
  } catch (error) {
    if (requestVersion !== backgroundLoadVersion) return;
    const detail = error instanceof Error ? error.message : "The internet image could not be loaded.";
    setStatus(detail, "error");
  } finally {
    backgroundUrlInput.disabled = false;
    backgroundUrlButton.disabled = false;
    backgroundUrlButton.textContent = "Apply";
  }
});

document.querySelector("#customColor").addEventListener("input", (event) => setBackgroundColor(event.target.value));
portraitOrientationBtn.addEventListener("click", () => setPageOrientation("portrait"));
landscapeOrientationBtn.addEventListener("click", () => setPageOrientation("landscape"));

document.querySelector("#zoomInput").addEventListener("input", (event) => {
  state.zoom = Number(event.target.value) / 100;
  document.querySelector("#zoomValue").textContent = `${event.target.value}%`;
  renderPhoto();
});
document.querySelector("#horizontalInput").addEventListener("input", (event) => {
  state.horizontal = Number(event.target.value);
  setPositionValue("#horizontalValue", state.horizontal);
  renderPhoto();
});
document.querySelector("#verticalInput").addEventListener("input", (event) => {
  state.vertical = Number(event.target.value);
  setPositionValue("#verticalValue", state.vertical);
  renderPhoto();
});
document.querySelector("#rotationInput").addEventListener("input", (event) => {
  state.rotation = Number(event.target.value);
  document.querySelector("#rotationValue").textContent = `${state.rotation}°`;
  renderPhoto();
});
[
  ["brightness", "#brightnessInput", "#brightnessValue"],
  ["contrast", "#contrastInput", "#contrastValue"],
  ["saturation", "#saturationInput", "#saturationValue"],
].forEach(([setting, inputSelector, outputSelector]) => {
  document.querySelector(inputSelector).addEventListener("input", (event) => {
    state[setting] = Number(event.target.value);
    document.querySelector(outputSelector).textContent = `${event.target.value}%`;
    renderPhoto();
  });
});
flipHorizontalBtn.addEventListener("click", () => {
  state.flipHorizontal = !state.flipHorizontal;
  flipHorizontalBtn.setAttribute("aria-pressed", String(state.flipHorizontal));
  renderPhoto();
});
flipVerticalBtn.addEventListener("click", () => {
  state.flipVertical = !state.flipVertical;
  flipVerticalBtn.setAttribute("aria-pressed", String(state.flipVertical));
  renderPhoto();
});
centerBtn.addEventListener("click", () => {
  resetPhotoEdits();
  renderPhoto();
  setStatus("All image edits were reset.", "success");
});

document.querySelector("#autoFixBtn").addEventListener("click", () => {
  if (!state.original) return;
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 64;
  sampleCanvas.height = 64;
  const sampleContext = sampleCanvas.getContext("2d", { willReadFrequently: true });
  if (!sampleContext) {
    setStatus("Auto Edit could not analyze this photo in your browser.", "error");
    return;
  }
  sampleContext.drawImage(state.original, 0, 0, sampleCanvas.width, sampleCanvas.height);
  const pixels = sampleContext.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;
  let luminanceTotal = 0;
  let saturationTotal = 0;
  let luminanceMin = 255;
  let luminanceMax = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    luminanceTotal += luminance;
    luminanceMin = Math.min(luminanceMin, luminance);
    luminanceMax = Math.max(luminanceMax, luminance);
    const channelMax = Math.max(red, green, blue);
    const channelMin = Math.min(red, green, blue);
    saturationTotal += channelMax === 0 ? 0 : (channelMax - channelMin) / channelMax;
  }
  const sampleCount = pixels.length / 4;
  const averageLuminance = luminanceTotal / sampleCount;
  const averageSaturation = saturationTotal / sampleCount;
  state.brightness = Math.max(88, Math.min(115, Math.round((128 / Math.max(1, averageLuminance)) * 100)));
  state.contrast = Math.max(90, Math.min(115, Math.round((180 / Math.max(1, luminanceMax - luminanceMin)) * 100)));
  state.saturation = Math.max(90, Math.min(115, Math.round(100 + (0.3 - averageSaturation) * 45)));
  state.coverMode = true;
  state.zoom = 1;
  state.horizontal = 0;
  state.vertical = 0;
  state.rotation = 0;
  state.flipHorizontal = false;
  state.flipVertical = false;
  setPhotoControlValue("#zoomInput", "#zoomValue", 100, "100%");
  setPhotoControlValue("#horizontalInput", "#horizontalValue", 0, "Center");
  setPhotoControlValue("#verticalInput", "#verticalValue", 0, "Center");
  setPhotoControlValue("#rotationInput", "#rotationValue", 0, "0°");
  setPhotoControlValue("#brightnessInput", "#brightnessValue", state.brightness, `${state.brightness}%`);
  setPhotoControlValue("#contrastInput", "#contrastValue", state.contrast, `${state.contrast}%`);
  setPhotoControlValue("#saturationInput", "#saturationValue", state.saturation, `${state.saturation}%`);
  flipHorizontalBtn.setAttribute("aria-pressed", "false");
  flipVerticalBtn.setAttribute("aria-pressed", "false");
  renderPhoto();
  setStatus("Auto Edit applied. Framing, light and color were balanced for this photo.", "success");
});

document.querySelector("#enhancePhotoBtn").addEventListener("click", () => {
  if (!state.original) return;

  state.brightness = 108;
  state.contrast = 112;
  state.saturation = 106;
  state.coverMode = true;
  state.zoom = 1;
  state.horizontal = 0;
  state.vertical = 0;
  state.rotation = 0;
  state.flipHorizontal = false;
  state.flipVertical = false;

  setPhotoControlValue("#zoomInput", "#zoomValue", 100, "100%");
  setPhotoControlValue("#horizontalInput", "#horizontalValue", 0, "Center");
  setPhotoControlValue("#verticalInput", "#verticalValue", 0, "Center");
  setPhotoControlValue("#rotationInput", "#rotationValue", 0, "0°");
  setPhotoControlValue("#brightnessInput", "#brightnessValue", state.brightness, `${state.brightness}%`);
  setPhotoControlValue("#contrastInput", "#contrastValue", state.contrast, `${state.contrast}%`);
  setPhotoControlValue("#saturationInput", "#saturationValue", state.saturation, `${state.saturation}%`);
  flipHorizontalBtn.setAttribute("aria-pressed", "false");
  flipVerticalBtn.setAttribute("aria-pressed", "false");
  renderPhoto();
  setStatus("Enhance applied. Brightness, contrast and color were strengthened.", "success");
});

let cropSource = null;
let cropRatio = 210 / 297;
let cropCallback = null;
let cropDrag = null;

function getCropRegion() {
  if (!cropSource) return null;
  const zoom = Number(document.querySelector("#cropZoomInput").value) / 100;
  const xPosition = (Number(document.querySelector("#cropXInput").value) + 50) / 100;
  const yPosition = (Number(document.querySelector("#cropYInput").value) + 50) / 100;
  let cropWidth = cropSource.naturalWidth / zoom;
  let cropHeight = cropWidth / cropRatio;
  if (cropHeight > cropSource.naturalHeight / zoom) {
    cropHeight = cropSource.naturalHeight / zoom;
    cropWidth = cropHeight * cropRatio;
  }
  const maxX = Math.max(0, cropSource.naturalWidth - cropWidth);
  const maxY = Math.max(0, cropSource.naturalHeight - cropHeight);
  const sx = maxX * xPosition;
  const sy = maxY * yPosition;
  return { sx, sy, cropWidth, cropHeight };
}

function drawCropPreview() {
  if (!cropSource) return;
  const canvas = document.querySelector("#cropCanvas");
  const previewWidth = 300;
  const previewHeight = Math.round(previewWidth / cropRatio);
  canvas.width = previewWidth;
  canvas.height = previewHeight;
  const context = canvas.getContext("2d");
  if (!context) return;
  const region = getCropRegion();
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, previewWidth, previewHeight);
  context.drawImage(
    cropSource,
    region.sx,
    region.sy,
    region.cropWidth,
    region.cropHeight,
    0,
    0,
    previewWidth,
    previewHeight,
  );
}

function openPhotoCrop(image, ratio, callback) {
  cropSource = image;
  cropRatio = ratio || 210 / 297;
  cropCallback = callback || null;
  document.querySelector("#cropZoomInput").value = "100";
  document.querySelector("#cropXInput").value = "0";
  document.querySelector("#cropYInput").value = "0";
  document.querySelector("#cropDialogTitle").textContent = callback ? "Adjust photo" : "Crop photo";
  document.querySelector("#cropDialogInfo").textContent = "Drag to reposition; scroll or use the controls to zoom and fine-tune.";
  drawCropPreview();
  document.querySelector("#cropDialog").showModal();
}

["cropZoomInput", "cropXInput", "cropYInput"].forEach((id) => {
  document.querySelector(`#${id}`).addEventListener("input", drawCropPreview);
});

const cropCanvas = document.querySelector("#cropCanvas");
cropCanvas.addEventListener("pointerdown", (event) => {
  if (!cropSource || (event.pointerType === "mouse" && event.button !== 0)) return;
  cropDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    x: Number(document.querySelector("#cropXInput").value),
    y: Number(document.querySelector("#cropYInput").value),
  };
  cropCanvas.setPointerCapture(event.pointerId);
  cropCanvas.classList.add("is-dragging");
  event.preventDefault();
});
cropCanvas.addEventListener("pointermove", (event) => {
  if (!cropDrag || event.pointerId !== cropDrag.pointerId) return;
  const bounds = cropCanvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  document.querySelector("#cropXInput").value = String(Math.max(-50, Math.min(50, cropDrag.x + ((event.clientX - cropDrag.startX) / bounds.width) * 100)));
  document.querySelector("#cropYInput").value = String(Math.max(-50, Math.min(50, cropDrag.y + ((event.clientY - cropDrag.startY) / bounds.height) * 100)));
  drawCropPreview();
});
function finishCropDrag(event) {
  if (!cropDrag || event.pointerId !== cropDrag.pointerId) return;
  cropDrag = null;
  cropCanvas.classList.remove("is-dragging");
}
cropCanvas.addEventListener("pointerup", finishCropDrag);
cropCanvas.addEventListener("pointercancel", finishCropDrag);
cropCanvas.addEventListener("lostpointercapture", finishCropDrag);
cropCanvas.addEventListener("wheel", (event) => {
  if (!cropSource) return;
  event.preventDefault();
  const control = document.querySelector("#cropZoomInput");
  const nextValue = Math.max(Number(control.min), Math.min(Number(control.max), Number(control.value) + (event.deltaY < 0 ? 5 : -5)));
  control.value = String(nextValue);
  drawCropPreview();
}, { passive: false });

document.querySelector("#closeCropBtn").addEventListener("click", () => {
  document.querySelector("#cropDialog").close();
});
document.querySelector("#resetCropBtn").addEventListener("click", () => {
  document.querySelector("#cropZoomInput").value = "100";
  document.querySelector("#cropXInput").value = "0";
  document.querySelector("#cropYInput").value = "0";
  drawCropPreview();
});
document.querySelector("#applyCropBtn").addEventListener("click", () => {
  if (!cropSource) return;
  const region = getCropRegion();
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 3000 / region.cropWidth, 3000 / region.cropHeight);
  canvas.width = Math.max(1, Math.round(region.cropWidth * scale));
  canvas.height = Math.max(1, Math.round(region.cropHeight * scale));
  const context = canvas.getContext("2d");
  context.drawImage(
    cropSource,
    region.sx,
    region.sy,
    region.cropWidth,
    region.cropHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  canvas.toBlob(async (blob) => {
    if (!blob) {
      setStatus("The cropped photo could not be created.", "error");
      return;
    }
    if (cropCallback) {
      await cropCallback(blob);
    } else {
      const cropped = await loadImage(blob);
      state.file = new File([blob], state.file?.name || "cropped-photo.png", { type: "image/png" });
      state.original = cropped;
      state.foreground = null;
      resetPhotoEdits();
      renderPhoto();
      setStatus("Photo cropped successfully.", "success");
    }
    document.querySelector("#cropDialog").close();
  }, "image/png");
});

document.querySelector("#cropPhotoBtn").addEventListener("click", () => {
  if (!state.original) return;
  const ratio = state.orientation === "portrait" ? 210 / 297 : 297 / 210;
  openPhotoCrop(state.original, ratio);
});

previewPhotoBtn.addEventListener("click", () => {
  if (!state.original) return;
  try {
    singlePreviewImage.src = photoCanvas.toDataURL("image/png");
    const qualitySelect = document.querySelector("#singlePreviewQuality");
    document.querySelector("#singlePreviewInfo").textContent = `${state.size.label} · ${qualitySelect.value} DPI`;
    singlePreviewDialog.showModal();
  } catch (error) {
    setStatus(`Preview could not be opened: ${error.message}`, "error");
  }
});

document.querySelector("#singlePreviewQuality").addEventListener("change", (event) => {
  document.querySelector("#singlePreviewInfo").textContent = `${state.size.label} · ${event.target.value} DPI`;
});

document.querySelector("#closeSinglePreviewBtn").addEventListener("click", () => singlePreviewDialog.close());
singlePreviewDialog.addEventListener("click", (event) => {
  if (event.target === singlePreviewDialog) singlePreviewDialog.close();
});

downloadBtn.addEventListener("click", () => {
  if (!state.original) {
    setStatus("Upload a photo before downloading.", "error");
    return;
  }
  const selectedDpi = Number(document.querySelector("#singlePreviewQuality").value);
  downloadCanvas(photoCanvas, "bajigar-a4-photo.png", selectedDpi);
});

document.querySelector("#singlePreviewPrintBtn").addEventListener("click", () => {
  if (!state.original) return;
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    setStatus("Allow pop-ups to print the photo.", "error");
    return;
  }
  try {
    const imageUrl = photoCanvas.toDataURL("image/png");
    const { width, height } = state.size;
    printWindow.document.write(`<!doctype html><html><head><title>BAJIGAR Editor · ${state.size.label}</title><style>@page{size:A4 ${state.orientation};margin:0}html,body{width:100%;height:100%;margin:0}body{display:grid;place-items:center}img{display:block;width:${width}mm;height:${height}mm;object-fit:contain}</style></head><body><img src="${imageUrl}" alt="A4 photo"></body></html>`);
    printWindow.document.close();
    const printImage = printWindow.document.querySelector("img");
    const print = () => {
      if (!printImage.naturalWidth) {
        printWindow.close();
        setStatus("The A4 photo could not be loaded for printing.", "error");
        return;
      }
      try {
        printWindow.onafterprint = () => printWindow.close();
        printWindow.focus();
        printWindow.print();
        setStatus("Print dialog opened for the A4 photo.", "success");
      } catch (error) {
        printWindow.close();
        setStatus(`Photo could not be printed: ${error.message}`, "error");
      }
    };
    const handlePrintError = () => {
      printWindow.close();
      setStatus("The A4 photo could not be loaded for printing.", "error");
    };
    if (printImage.complete) print();
    else {
      printImage.addEventListener("load", print, { once: true });
      printImage.addEventListener("error", handlePrintError, { once: true });
    }
  } catch (error) {
    printWindow.close();
    setStatus(`Photo could not be prepared for printing: ${error.message}`, "error");
  }
});

window.addEventListener("error", (event) => {
  if (!event.error) return;
  console.error("Unexpected editor error:", event.error);
  setStatus("Something went wrong while processing that action. Please try again; refresh the editor if it continues.", "error");
});
window.addEventListener("unhandledrejection", (event) => {
  console.error("Unexpected editor operation failed:", event.reason);
  setStatus("The operation could not be completed. Please try again; refresh the editor if it continues.", "error");
});

const bulkFeature = setupBulkFeature({
  loadImage,
  pxFromMm,
  addDpiMetadata,
  openCrop: openPhotoCrop,
  getSettings: () => ({
    size: getBulkPhotoSize(),
    backgroundColor: state.backgroundColor,
    background: state.background,
  }),
});
invalidateBulkSheets = bulkFeature.invalidateSheets;

const bulkBackgroundContainer = document.querySelector("#bulkBackgroundSwatches");
COLORS.forEach((color) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "bulk-background-swatch";
  button.style.backgroundColor = color;
  button.dataset.color = color;
  button.setAttribute("aria-label", `Set bulk sheet ${color} background`);
  button.addEventListener("click", () => {
    setBackgroundColor(color);
    document.querySelector("#bulkCustomColor").value = color;
  });
  bulkBackgroundContainer.append(button);
});
document.querySelector("#bulkCustomColor").addEventListener("input", (event) => {
  setBackgroundColor(event.target.value);
});

const singlePhotoWorkspace = document.querySelector("#singlePhotoWorkspace");
const singlePhotoTab = document.querySelector("#singlePhotoTab");
const bulkSheetsTab = document.querySelector("#bulkSheetsTab");
const imageResizerTab = document.querySelector("#imageResizerTab");
const imageResizerWorkspace = document.querySelector("#imageResizerWorkspace");
const frameStudioTab = document.querySelector("#frameStudioTab");
const frameStudioWorkspace = document.querySelector("#frameStudioWorkspace");
setupImageResizer();
setupFrameStudio({
  loadImage,
  addDpiMetadata,
  openCrop: openPhotoCrop,
});
const aboutContactNavigation = setupAboutContact();
let currentStudioMode = "single";

function selectStudioMode(mode) {
  aboutContactNavigation.close();
  currentStudioMode = mode;
  const activeTab = mode === "bulk" ? bulkSheetsTab : mode === "resize" ? imageResizerTab : mode === "frames" ? frameStudioTab : singlePhotoTab;
  document.body.classList.remove("is-video-studio");
  singlePhotoWorkspace.hidden = mode !== "single";
  document.querySelector("#bulk-tools").hidden = mode !== "bulk";
  imageResizerWorkspace.hidden = mode !== "resize";
  frameStudioWorkspace.hidden = mode !== "frames";
  [singlePhotoTab, bulkSheetsTab, imageResizerTab, frameStudioTab].forEach((tab) => {
    const selected = tab === activeTab;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-selected", String(selected));
  });
  if (mode === "bulk" || mode === "resize" || mode === "frames") {
    const workspace = mode === "bulk" ? document.querySelector("#bulk-tools") : mode === "resize" ? imageResizerWorkspace : frameStudioWorkspace;
    workspace.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

singlePhotoTab.addEventListener("click", () => selectStudioMode("single"));
bulkSheetsTab.addEventListener("click", () => selectStudioMode("bulk"));
imageResizerTab.addEventListener("click", () => selectStudioMode("resize"));
frameStudioTab.addEventListener("click", () => selectStudioMode("frames"));

const whiteThemeBtn = document.querySelector("#whiteThemeBtn");
const darkThemeBtn = document.querySelector("#darkThemeBtn");
const themeButtons = [whiteThemeBtn, darkThemeBtn];

function setTheme(theme, persist = false) {
  const isDark = theme === "dark";
  document.body.dataset.theme = isDark ? "dark" : "light";
  themeButtons.forEach((button) => {
    const selected = button === (isDark ? darkThemeBtn : whiteThemeBtn);
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.querySelector('meta[name="theme-color"]').content = isDark ? "#17171c" : "#f5f6f8";

  if (persist) {
    try {
      localStorage.setItem("bajigar-editor-theme", isDark ? "dark" : "light");
    } catch (error) {
      console.warn("Could not save the color theme preference.", error);
    }
  }
}

let savedTheme = "light";
try {
  savedTheme = localStorage.getItem("bajigar-editor-theme") === "light" ? "light" : "dark";
} catch (error) {
  console.warn("Could not read the saved color theme preference.", error);
}
setTheme(savedTheme);
whiteThemeBtn.addEventListener("click", () => setTheme("light", true));
darkThemeBtn.addEventListener("click", () => setTheme("dark", true));

selectStudioMode("single");
setupEditorAssistant({
  setMode: selectStudioMode,
  getMode: () => currentStudioMode,
  loadPhoto: loadAssistantPhoto,
  applyPhotoPrompt: applyAssistantPhotoPrompt,
  choosePhoto: () => {
    selectStudioMode("single");
    photoInput.click();
  },
  hasPhoto: () => Boolean(state.original),
  autoEdit: () => document.querySelector("#autoFixBtn").click(),
  removeBackground: async () => {
    await handleRemoveBackground();
    if (statusBox.classList.contains("is-error")) throw new Error(statusText.textContent);
  },
  downloadPhoto: () => downloadCanvas(photoCanvas, "bajigar-edited-photo.png", DPI),
  setBackgroundColor,
  openGuide: (mode) => {
    if (mode === "bulk") startBulkGuide();
    else startGuide();
  },
});

const guidePanel = document.querySelector("#guidePanel");
const assistantPanel = document.querySelector("#assistantPanel");
const assistantMessages = document.querySelector("#assistantMessages");
const guideSteps = [
  {
    title: "Photo editing preview",
    description: "This sample preview stays inside the Assistant. It does not change your editor or upload your photo.",
  },
  {
    title: "Remove the background",
    description: "After choosing a photo, Remove Background separates the subject so you can replace the backdrop.",
    previewLabel: "Background removal preview",
  },
  {
    title: "Try a solid background",
    description: "Choose one of the color swatches to place a clean solid color behind the subject.",
    previewLabel: "Solid background preview",
  },
  {
    title: "Use a background image",
    description: "Upload a background image to create a custom look after removing the original background.",
    previewLabel: "Custom background preview",
  },
  {
    title: "Adjust position and scale",
    description: "Use Zoom and position sliders to frame the subject. The preview here illustrates the change without editing your photo.",
    previewLabel: "Framing preview",
  },
  {
    title: "Rotate or flip",
    description: "Use the rotation slider or flip buttons to straighten or mirror the image.",
    previewLabel: "Rotate and flip preview",
  },
  {
    title: "Adjust light and color",
    description: "Tune brightness, contrast, and saturation until the photo looks balanced.",
    previewLabel: "Light and color preview",
  },
  {
    title: "Choose page orientation",
    description: "Select Portrait or Landscape to fit the final photo to an A4 page.",
    previewLabel: "A4 landscape preview",
  },
  {
    title: "Preview, download, and print",
    description: "Review the finished page, then download a PNG or print it from the preview dialog.",
    previewLabel: "Ready to export",
  },
  {
    title: "Make passport-size sheets",
    description: "For multiple prints, open Passport Size, add photos, set size and copies, then generate A4 pages.",
    previewLabel: "Passport sheet preview",
  },
];
const bulkGuideSteps = [
  {
    title: "Upload multiple photos",
    description: "Add several JPG or PNG photos. The sample sheet preview here does not add files to your project.",
    previewLabel: "Sample A4 sheet",
  },
  {
    title: "Choose the photo size",
    description: "Choose a preset such as Passport 35 × 45 mm or enter a custom print size.",
    previewLabel: "Passport size layout",
  },
  {
    title: "Set copies for each photo",
    description: "Set the Copies field on each photo to choose how many prints it needs.",
    previewLabel: "Multiple copies layout",
  },
  {
    title: "Remove bulk backgrounds",
    description: "Use Remove Background to process the photos one at a time.",
    previewLabel: "Background processing",
  },
  {
    title: "Adjust spacing and margins",
    description: "Set spacing and page margins in millimeters to control how photos fit on A4.",
    previewLabel: "Spacing and margins",
  },
  {
    title: "Generate A4 sheets",
    description: "Generate print-ready 300 DPI pages and review the sheet preview before printing.",
    previewLabel: "Generated A4 sheet",
  },
  {
    title: "Print or review the sheets",
    description: "Review each page, then choose Print all to open the browser print dialog.",
    previewLabel: "Print-ready pages",
  },
];
let guideStepIndex = 0;
let guideMode = "single";

function renderGuidePreview(label = "Photo guide preview") {
  const output = document.querySelector("#guideLiveOutput");
  const canvas = document.querySelector("#guideCanvas");
  canvas.className = "";
  document.querySelector("#guideOutputLabel").textContent = label;
  output.hidden = false;
  canvas.width = 264;
  canvas.height = 352;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas preview is unavailable.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = guideStepIndex >= 2 ? "#dcecff" : "#f4f4f7";
  context.fillRect(32, 24, 200, 304);
  const sample = state.original || document.querySelector("#guideExample img");
  if (sample?.complete && sample.naturalWidth) {
    const scale = Math.min(184 / sample.naturalWidth, 278 / sample.naturalHeight);
    const width = sample.naturalWidth * scale;
    const height = sample.naturalHeight * scale;
    context.save();
    context.filter = guideStepIndex === 6 ? "brightness(1.12) contrast(1.08) saturate(.92)" : "none";
    context.translate(canvas.width / 2, canvas.height / 2);
    if (guideStepIndex === 5) {
      context.rotate(8 * Math.PI / 180);
      context.scale(-1, 1);
    } else if (guideStepIndex === 4) {
      context.scale(1.08, 1.08);
    }
    context.drawImage(sample, -width / 2, -height / 2, width, height);
    context.restore();
  }
  canvas.classList.add(`guide-demo-${guideStepIndex}`);
}

function renderBulkGuidePreview(label = "Sample A4 sheet") {
  const output = document.querySelector("#guideLiveOutput");
  const canvas = document.querySelector("#guideCanvas");
  canvas.className = "";
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas preview is unavailable.");
  document.querySelector("#guideOutputLabel").textContent = label;
  output.hidden = false;
  canvas.width = 264;
  canvas.height = 352;
  context.fillStyle = "#f8f8fa";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ffffff";
  context.fillRect(42, 20, 180, 312);
  context.strokeStyle = "#d6d8df";
  context.strokeRect(42, 20, 180, 312);
  const columns = guideStepIndex >= 2 ? 2 : 3;
  const rows = guideStepIndex >= 2 ? 3 : 4;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      context.fillStyle = (row + column) % 2 ? "#dcecff" : "#e8e4f7";
      context.fillRect(52 + column * 78, 35 + row * 72, 64, 58);
    }
  }
  canvas.className = "guide-bulk-preview";
}

function renderGuideStep() {
  const activeGuideSteps = guideMode === "bulk" ? bulkGuideSteps : guideSteps;
  const step = activeGuideSteps[guideStepIndex];
  document.querySelector("#guideTitle").textContent = step.title;
  document.querySelector("#guideDescription").textContent = step.description;
  document.querySelector("#guideExample").hidden = true;
  document.querySelector("#guideLiveOutput").hidden = false;
  document.querySelector("#guideProgress").replaceChildren(...activeGuideSteps.map((_, index) => {
    const marker = document.createElement("span");
    marker.className = `guide-progress-step${index === guideStepIndex ? " is-current" : ""}${index < guideStepIndex ? " is-complete" : ""}`;
    marker.setAttribute("aria-hidden", "true");
    return marker;
  }));
  document.querySelector("#guideBackBtn").disabled = guideStepIndex === 0;
  document.querySelector("#guideNextBtn").innerHTML = guideStepIndex === activeGuideSteps.length - 1
    ? "Finish guide <span aria-hidden=\"true\">✓</span>"
    : "Next step <span aria-hidden=\"true\">→</span>";
  try {
    if (guideMode === "bulk") renderBulkGuidePreview(step.previewLabel);
    else renderGuidePreview(step.previewLabel);
  } catch (error) {
    console.error("Assistant guide preview failed:", error);
    document.querySelector("#guideDescription").textContent = "The preview is unavailable right now. You can still follow these steps.";
  }
  assistantMessages.append(guidePanel);
  assistantMessages.scrollTop = assistantMessages.scrollHeight;
}

function closeGuide() {
  guidePanel.hidden = true;
  assistantPanel.classList.remove("has-guide");
}

function startGuide() {
  guideMode = "single";
  guideStepIndex = 0;
  guidePanel.hidden = false;
  assistantPanel.classList.add("has-guide");
  renderGuideStep();
}

function startBulkGuide() {
  guideMode = "bulk";
  guideStepIndex = 0;
  guidePanel.hidden = false;
  assistantPanel.classList.add("has-guide");
  renderGuideStep();
}

document.querySelector("#guideCloseBtn").addEventListener("click", closeGuide);
document.querySelector("#guideSkipBtn").addEventListener("click", closeGuide);
document.querySelector("#guideBackBtn").addEventListener("click", () => {
  if (guideStepIndex === 0) return;
  guideStepIndex -= 1;
  renderGuideStep();
});
document.querySelector("#guideNextBtn").addEventListener("click", () => {
  const activeGuideSteps = guideMode === "bulk" ? bulkGuideSteps : guideSteps;
  if (guideStepIndex === activeGuideSteps.length - 1) {
    closeGuide();
    return;
  }
  guideStepIndex += 1;
  renderGuideStep();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !guidePanel.hidden) closeGuide();
});

