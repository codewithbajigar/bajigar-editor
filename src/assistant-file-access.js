const MAX_TEXT_FILE_BYTES = 256 * 1024;
const MAX_DISPLAYED_CHARACTERS = 12_000;
const TEXT_FILE_EXTENSIONS = new Set([
  ".txt", ".md", ".csv", ".json", ".html", ".css", ".js", ".ts",
  ".xml", ".yaml", ".yml", ".log", ".ini", ".toml", ".py", ".ipynb",
  ".c", ".h", ".cpp", ".hpp", ".java", ".cs", ".go", ".rs", ".php",
  ".rb", ".swift", ".kt", ".scala", ".sh", ".bash", ".ps1", ".bat",
  ".cmd", ".sql", ".jsx", ".tsx", ".vue", ".svelte", ".scss", ".sass",
  ".less", ".jsonc", ".env",
]);
const FILE_NAME_PATTERN = String.raw`(?:"([^"]+)"|'([^']+)'|([^\s]+))`;

function matchedName(match, offset = 1) {
  return match.slice(offset, offset + 3).find(Boolean);
}

function parseFileCommand(input) {
  const command = input.trim();
  if (/^(?:list|show)\s+(?:the\s+)?files(?:\s+in\s+(?:the\s+)?folder)?$|^files\s+(?:dikhao|dikhaiye)$/i.test(command)) {
    return { type: "list" };
  }

  let match = new RegExp(`^(?:read|open|show)\\s+file\\s+${FILE_NAME_PATTERN}$`, "i").exec(command);
  if (match) return { type: "read", name: matchedName(match) };

  match = new RegExp(`^create\\s+file\\s+${FILE_NAME_PATTERN}\\s+with\\s+([\\s\\S]*)$`, "i").exec(command);
  if (match) return { type: "create", name: matchedName(match), content: match[4] };

  match = new RegExp(`^edit\\s+file\\s+${FILE_NAME_PATTERN}\\s+replace\\s+([\\s\\S]+?)\\s+with\\s+([\\s\\S]*)$`, "i").exec(command);
  if (match) return { type: "edit", name: matchedName(match), search: match[4], replacement: match[5] };

  match = new RegExp(`^(?:rename|move)\\s+file\\s+${FILE_NAME_PATTERN}\\s+to\\s+${FILE_NAME_PATTERN}$`, "i").exec(command);
  if (match) return { type: "rename", name: matchedName(match), newName: matchedName(match, 4) };

  match = new RegExp(`^(?:delete|remove)\\s+file\\s+${FILE_NAME_PATTERN}$`, "i").exec(command);
  if (match) return { type: "delete", name: matchedName(match) };

  return null;
}

function safeFileName(name) {
  const trimmed = name.trim();
  if (
    !trimmed
    || trimmed.length > 255
    || trimmed === "."
    || trimmed === ".."
    || /[<>:"/\\|?*\u0000-\u001f]/.test(trimmed)
    || /[. ]$/.test(trimmed)
    || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(trimmed)
  ) return null;
  return trimmed;
}

function isTextFile(name) {
  const extension = name.match(/\.[^.]+$/)?.[0]?.toLowerCase();
  return extension ? TEXT_FILE_EXTENSIONS.has(extension) : false;
}

function isNotFound(error) {
  return error && error.name === "NotFoundError";
}

export function createAssistantFileAccess({
  directoryPicker,
  confirmAction,
} = {}) {
  let directoryHandle = null;
  const pickDirectory = directoryPicker || ((options) => window.showDirectoryPicker(options));
  const confirm = confirmAction || ((message) => window.confirm(message));

  async function connectFolder() {
    if (!directoryPicker && (typeof window === "undefined" || typeof window.showDirectoryPicker !== "function")) {
      throw new Error("Folder access is not supported in this browser. Use a recent version of Chrome or Edge.");
    }

    const selected = await pickDirectory({ mode: "readwrite" });
    const permission = await selected.queryPermission({ mode: "readwrite" });
    const granted = permission === "granted"
      ? permission
      : await selected.requestPermission({ mode: "readwrite" });
    if (granted !== "granted") {
      throw new Error("Folder read/write permission was not granted.");
    }
    directoryHandle = selected;
    return selected.name;
  }

  async function getDirectory() {
    if (!directoryHandle) {
      throw new Error("Connect a folder with the Files button before using file commands.");
    }
    const permission = await directoryHandle.queryPermission({ mode: "readwrite" });
    if (permission !== "granted") {
      throw new Error("Folder permission expired. Choose the folder again and grant read/write access.");
    }
    return directoryHandle;
  }

  async function findFile(directory, name) {
    try {
      return await directory.getFileHandle(name);
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async function readText(directory, name) {
    if (!isTextFile(name)) {
      return { error: "For privacy and safety, the Assistant can read or edit text files only (such as TXT, MD, CSV, JSON, HTML, CSS, JS, or TS)." };
    }
    const handle = await findFile(directory, name);
    if (!handle) return { error: `I couldn't find "${name}" in the connected folder.` };
    const file = await handle.getFile();
    if (file.size > MAX_TEXT_FILE_BYTES) {
      return { error: `"${name}" is larger than the 256 KB text-file limit.` };
    }
    return { handle, content: await file.text() };
  }

  async function writeText(handle, content) {
    if (new Blob([content]).size > MAX_TEXT_FILE_BYTES) {
      return "The text exceeds the 256 KB file limit; nothing was saved.";
    }
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    return null;
  }

  async function listFiles(directory) {
    const names = [];
    let hasMore = false;
    for await (const [name, handle] of directory.entries()) {
      if (handle.kind !== "file") continue;
      if (names.length === 100) {
        hasMore = true;
        break;
      }
      names.push(name);
    }
    names.sort((left, right) => left.localeCompare(right));
    if (names.length === 0) return `The connected folder "${directory.name}" has no files at its top level.`;
    return `Files in "${directory.name}":\n${names.map((name) => `• ${name}`).join("\n")}${hasMore ? "\n• (showing the first 100 files)" : ""}`;
  }

  async function createFile(directory, name, content) {
    const safeName = safeFileName(name);
    if (!safeName || !isTextFile(safeName)) {
      return "Choose a safe filename with a text extension, such as notes.txt or plan.md.";
    }
    if (new Blob([content]).size > MAX_TEXT_FILE_BYTES) {
      return "The text exceeds the 256 KB file limit; nothing was saved.";
    }
    const existing = await findFile(directory, safeName);
    if (existing && !confirm(`Overwrite "${safeName}" in "${directory.name}"?`)) {
      return `Cancelled. "${safeName}" was not changed.`;
    }
    const handle = existing || await directory.getFileHandle(safeName, { create: true });
    await writeText(handle, content);
    return `${existing ? "Updated" : "Created"} "${safeName}" locally. Its contents were not sent to Gemini.`;
  }

  async function editFile(directory, name, search, replacement) {
    const safeName = safeFileName(name);
    if (!safeName || !search) return "Give a valid filename and non-empty text to replace.";
    const result = await readText(directory, safeName);
    if (result.error) return result.error;
    if (!result.content.includes(search)) return `I couldn't find that exact text in "${safeName}"; the file was not changed.`;
    const updated = result.content.split(search).join(replacement);
    if (new Blob([updated]).size > MAX_TEXT_FILE_BYTES) {
      return "The edited text exceeds the 256 KB file limit; nothing was changed.";
    }
    if (!confirm(`Replace every matching occurrence in "${safeName}"?`)) {
      return `Cancelled. "${safeName}" was not changed.`;
    }
    await writeText(result.handle, updated);
    return `Updated "${safeName}" locally. Its contents were not sent to Gemini.`;
  }

  async function renameFile(directory, name, newName) {
    const safeName = safeFileName(name);
    const safeNewName = safeFileName(newName);
    if (!safeName || !safeNewName || safeName === safeNewName) {
      return "Give two different, valid filenames.";
    }
    const source = await findFile(directory, safeName);
    if (!source) return `I couldn't find "${safeName}" in the connected folder.`;
    if (await findFile(directory, safeNewName)) {
      return `"${safeNewName}" already exists; no files were changed.`;
    }

    const sourceFile = await source.getFile();
    let destinationCreated = false;
    try {
      const destination = await directory.getFileHandle(safeNewName, { create: true });
      destinationCreated = true;
      const writable = await destination.createWritable();
      await writable.write(sourceFile);
      await writable.close();
    } catch (error) {
      if (destinationCreated) {
        try {
          await directory.removeEntry(safeNewName);
        } catch (cleanupError) {
          console.error("Could not remove an incomplete renamed file.", cleanupError);
        }
      }
      throw error;
    }
    try {
      await directory.removeEntry(safeName);
    } catch (error) {
      console.error("Could not remove the original after copying a file to its new name.", error);
      return `A copy was saved as "${safeNewName}", but the original "${safeName}" remains because it could not be removed.`;
    }
    return `Renamed "${safeName}" to "${safeNewName}" locally.`;
  }

  async function deleteFile(directory, name) {
    const safeName = safeFileName(name);
    if (!safeName) return "Give a valid filename to delete.";
    const handle = await findFile(directory, safeName);
    if (!handle) return `I couldn't find "${safeName}" in the connected folder.`;
    if (!confirm(`Permanently delete "${safeName}" from "${directory.name}"?`)) {
      return `Cancelled. "${safeName}" was not deleted.`;
    }
    await directory.removeEntry(safeName);
    return `Deleted "${safeName}" from the connected folder.`;
  }

  async function handleRequest(prompt) {
    const command = parseFileCommand(prompt);
    if (!command) return null;
    if (!directoryHandle) {
      return "Pehle Assistant ke Files button se ek folder choose karke read/write permission dein. File contents Gemini ko nahi bheje jaate.";
    }
    const directory = await getDirectory();
    switch (command.type) {
      case "list":
        return listFiles(directory);
      case "read": {
        const name = safeFileName(command.name);
        if (!name) return "Give a valid filename to read.";
        const result = await readText(directory, name);
        if (result.error) return result.error;
        const content = result.content.length > MAX_DISPLAYED_CHARACTERS
          ? `${result.content.slice(0, MAX_DISPLAYED_CHARACTERS)}\n\n[Preview clipped at 12,000 characters; the local file was not changed.]`
          : result.content;
        return `Contents of "${name}" (shown locally; not sent to Gemini):\n\n${content}`;
      }
      case "create":
        return createFile(directory, command.name, command.content);
      case "edit":
        return editFile(directory, command.name, command.search, command.replacement);
      case "rename":
        return renameFile(directory, command.name, command.newName);
      case "delete":
        return deleteFile(directory, command.name);
      default:
        return null;
    }
  }

  return {
    connectFolder,
    handleRequest,
    isFileCommand: (prompt) => parseFileCommand(prompt) !== null,
  };
}
