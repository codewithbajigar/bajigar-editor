import "./image-resizer.css";

const MAX_OUTPUT_SIDE = 10000;
const MAX_OUTPUT_PIXELS = 40000000;
const JPEG_MIN_QUALITY = 0.1;
let picaInstancePromise;

function getPica() {
  if (!picaInstancePromise) {
    picaInstancePromise = import("pica")
      .then(({ default: createPica }) => createPica())
      .catch((error) => {
        picaInstancePromise = undefined;
        throw error;
      });
  }
  return picaInstancePromise;
}

function resizeDimensions(width, height, percentage) {
  const scale = percentage / 100;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function validateDimensions(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error("Enter a width and height greater than zero.");
  }
  if (width > MAX_OUTPUT_SIDE || height > MAX_OUTPUT_SIDE || width * height > MAX_OUTPUT_PIXELS) {
    throw new Error("Output dimensions are limited to 10,000 px per side and 40 megapixels.");
  }
}

function formatBytes(bytes) {
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function encodeImage(image, width, height, type, quality) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const resizer = await getPica();
  await resizer.resize(image, canvas);
  let outputCanvas = canvas;
  if (type === "image/jpeg") {
    outputCanvas = document.createElement("canvas");
    outputCanvas.width = width;
    outputCanvas.height = height;
    const context = outputCanvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare the image for resizing.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(canvas, 0, 0);
  }
  const blob = await resizer.toBlob(outputCanvas, type, quality);
  if (!blob) throw new Error("Your browser could not create this image. Try another format.");
  return blob;
}

async function encodeForTarget(image, width, height, type, targetBytes, maxQuality) {
  let outputWidth = width;
  let outputHeight = height;

  for (let attempt = 0; attempt < 18; attempt += 1) {
    if (type !== "image/jpeg") {
      const blob = await encodeImage(image, outputWidth, outputHeight, type);
      if (blob.size <= targetBytes) return { blob, width: outputWidth, height: outputHeight, reachedTarget: true };
      if (outputWidth === 1 && outputHeight === 1) return { blob, width: outputWidth, height: outputHeight, reachedTarget: false };
      const scale = Math.max(0.1, Math.min(0.9, Math.sqrt(targetBytes / blob.size) * 0.92));
      outputWidth = Math.max(1, Math.floor(outputWidth * scale));
      outputHeight = Math.max(1, Math.floor(outputHeight * scale));
      continue;
    }

    const smallestBlob = await encodeImage(image, outputWidth, outputHeight, type, JPEG_MIN_QUALITY);
    if (smallestBlob.size <= targetBytes) {
      let bestBlob = smallestBlob;
      let bestQuality = JPEG_MIN_QUALITY;
      const largestBlob = await encodeImage(image, outputWidth, outputHeight, type, maxQuality);
      if (largestBlob.size <= targetBytes) {
        return { blob: largestBlob, width: outputWidth, height: outputHeight, quality: maxQuality, reachedTarget: true };
      }

      let low = JPEG_MIN_QUALITY;
      let high = maxQuality;
      for (let search = 0; search < 8; search += 1) {
        const quality = (low + high) / 2;
        const candidate = await encodeImage(image, outputWidth, outputHeight, type, quality);
        if (candidate.size <= targetBytes) {
          bestBlob = candidate;
          bestQuality = quality;
          low = quality;
        } else {
          high = quality;
        }
      }
      return { blob: bestBlob, width: outputWidth, height: outputHeight, quality: bestQuality, reachedTarget: true };
    }

    if (outputWidth === 1 && outputHeight === 1) {
      return { blob: smallestBlob, width: outputWidth, height: outputHeight, quality: JPEG_MIN_QUALITY, reachedTarget: false };
    }
    const scale = Math.max(0.1, Math.min(0.9, Math.sqrt(targetBytes / smallestBlob.size) * 0.92));
    outputWidth = Math.max(1, Math.floor(outputWidth * scale));
    outputHeight = Math.max(1, Math.floor(outputHeight * scale));
  }

  const blob = await encodeImage(image, outputWidth, outputHeight, type, type === "image/jpeg" ? JPEG_MIN_QUALITY : undefined);
  return { blob, width: outputWidth, height: outputHeight, quality: type === "image/jpeg" ? JPEG_MIN_QUALITY : undefined, reachedTarget: blob.size <= targetBytes };
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This image could not be opened. Try a different image file."));
    image.src = url;
  });
}

export function setupImageResizer() {
  const input = document.querySelector("#imageResizerInput");
  const dropZone = document.querySelector("#imageResizerDropZone");
  const widthInput = document.querySelector("#imageResizerWidth");
  const heightInput = document.querySelector("#imageResizerHeight");
  const percentageInput = document.querySelector("#imageResizerPercentage");
  const applyPercentageButton = document.querySelector("#imageResizerApplyPercentage");
  const formatInput = document.querySelector("#imageResizerFormat");
  const qualityInput = document.querySelector("#imageResizerQuality");
  const qualityValue = document.querySelector("#imageResizerQualityValue");
  const targetSizeInput = document.querySelector("#imageResizerTargetSize");
  const processButton = document.querySelector("#imageResizerProcess");
  const downloadButton = document.querySelector("#imageResizerDownload");
  const status = document.querySelector("#imageResizerStatus");
  const sourceInfo = document.querySelector("#imageResizerSourceInfo");
  const emptyPreview = document.querySelector("#imageResizerEmpty");
  const previewGrid = document.querySelector("#imageResizerPreviewGrid");
  const resultPanel = document.querySelector("#imageResizerResultPanel");
  const resultInfo = document.querySelector("#imageResizerResultInfo");
  const originalPreview = document.querySelector("#imageResizerOriginalPreview");
  const resultPreview = document.querySelector("#imageResizerResultPreview");
  const originalDimensions = document.querySelector("#imageResizerOriginalDimensions");
  const resultDimensions = document.querySelector("#imageResizerResultDimensions");
  const resultSummary = document.querySelector("#imageResizerResultSummary");
  let sourceImage;
  let sourceUrl;
  let resultUrl;
  let resultBlob;
  let originalFile;
  let processing = false;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  }

  function clearResult() {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = undefined;
    resultBlob = undefined;
    resultPanel.hidden = true;
    resultInfo.hidden = true;
    downloadButton.hidden = true;
    downloadButton.removeAttribute("href");
    downloadButton.removeAttribute("download");
    resultPreview.removeAttribute("src");
    processButton.disabled = !sourceImage || processing;
  }

  async function setSource(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("Choose a supported image file.", true);
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    let image;
    try {
      image = await loadImage(nextUrl);
    } catch (error) {
      URL.revokeObjectURL(nextUrl);
      setStatus(error.message, true);
      return;
    }

    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    clearResult();
    sourceUrl = nextUrl;
    sourceImage = image;
    originalFile = file;
    originalPreview.src = sourceUrl;
    originalDimensions.textContent = `${image.naturalWidth} × ${image.naturalHeight} px`;
    widthInput.value = String(image.naturalWidth);
    heightInput.value = String(image.naturalHeight);
    sourceInfo.textContent = `${file.name} · ${image.naturalWidth} × ${image.naturalHeight} px · ${formatBytes(file.size)}`;
    sourceInfo.hidden = false;
    emptyPreview.hidden = true;
    previewGrid.hidden = false;
    applyPercentageButton.disabled = false;
    processButton.disabled = false;
    setStatus("Image ready. Set dimensions or apply a percentage, then resize.");
  }

  input.addEventListener("change", () => {
    setSource(input.files?.[0]);
    input.value = "";
  });

  dropZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropZone.classList.add("is-dragging");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("is-dragging"));
  dropZone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropZone.classList.remove("is-dragging");
    setSource(event.dataTransfer.files?.[0]);
  });

  applyPercentageButton.addEventListener("click", () => {
    const percentage = Number(percentageInput.value);
    if (!sourceImage || !Number.isFinite(percentage) || percentage < 1 || percentage > 500) {
      setStatus("Enter a percentage from 1 to 500.", true);
      return;
    }
    const dimensions = resizeDimensions(sourceImage.naturalWidth, sourceImage.naturalHeight, percentage);
    widthInput.value = String(dimensions.width);
    heightInput.value = String(dimensions.height);
    clearResult();
    setStatus(`Dimensions set to ${dimensions.width} × ${dimensions.height} px.`);
  });

  formatInput.addEventListener("change", () => {
    const isJpeg = formatInput.value === "image/jpeg";
    qualityInput.disabled = !isJpeg;
    targetSizeInput.disabled = false;
    clearResult();
  });
  qualityInput.addEventListener("input", () => {
    qualityValue.value = `${qualityInput.value}%`;
    qualityValue.textContent = `${qualityInput.value}%`;
    clearResult();
  });
  [widthInput, heightInput, targetSizeInput].forEach((field) => field.addEventListener("input", clearResult));

  processButton.addEventListener("click", async () => {
    if (!sourceImage || processing) return;
    const width = Number(widthInput.value);
    const height = Number(heightInput.value);
    const targetKB = targetSizeInput.value === "" ? undefined : Number(targetSizeInput.value);
    try {
      validateDimensions(width, height);
      if (targetKB !== undefined && (!Number.isFinite(targetKB) || targetKB < 1 || targetKB > 100000)) {
        throw new Error("Target size must be between 1 and 100,000 KB.");
      }
    } catch (error) {
      setStatus(error.message, true);
      return;
    }

    processing = true;
    processButton.disabled = true;
    clearResult();
    setStatus("Resizing image locally…");
    try {
      const type = formatInput.value;
      const quality = Number(qualityInput.value) / 100;
      const result = targetKB === undefined
        ? { blob: await encodeImage(sourceImage, width, height, type, type === "image/jpeg" ? quality : undefined), width, height, reachedTarget: true }
        : await encodeForTarget(sourceImage, width, height, type, targetKB * 1024, quality);

      clearResult();
      resultBlob = result.blob;
      resultUrl = URL.createObjectURL(result.blob);
      resultPreview.src = resultUrl;
      resultDimensions.textContent = `${result.width} × ${result.height} px`;
      resultPanel.hidden = false;
      resultInfo.hidden = false;
      resultSummary.textContent = `${type === "image/jpeg" ? "JPEG" : "PNG"} · ${result.width} × ${result.height} px · ${formatBytes(result.blob.size)}${targetKB === undefined ? "" : result.reachedTarget ? ` · within ${targetKB} KB target` : ` · could not reach ${targetKB} KB target`}`;
      const filename = originalFile.name.replace(/\.[^.]+$/, "") || "image";
      downloadButton.href = resultUrl;
      downloadButton.download = `${filename}-resized.${type === "image/jpeg" ? "jpg" : "png"}`;
      downloadButton.hidden = false;
      if (targetKB !== undefined && !result.reachedTarget) {
        setStatus(`The smallest available output is ${formatBytes(result.blob.size)}; it is still larger than your target.`, true);
      } else {
        setStatus("Image resized and ready to download.");
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The image could not be resized.", true);
    } finally {
      processing = false;
      processButton.disabled = !sourceImage;
    }
  });
}
