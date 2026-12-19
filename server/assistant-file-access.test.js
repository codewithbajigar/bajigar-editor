import assert from "node:assert/strict";
import test from "node:test";
import { createAssistantFileAccess } from "../src/assistant-file-access.js";

function createMemoryFolder(initialFiles = {}) {
  const files = new Map(Object.entries(initialFiles));
  const missingFile = () => Object.assign(new Error("File not found"), { name: "NotFoundError" });
  const makeFileHandle = (name) => ({
    kind: "file",
    async getFile() {
      return new Blob([files.get(name)]);
    },
    async createWritable() {
      let contents = "";
      return {
        async write(value) {
          contents = typeof value === "string" ? value : await value.text();
        },
        async close() {
          files.set(name, contents);
        },
      };
    },
  });
  return {
    name: "Picked folder",
    files,
    async queryPermission() { return "granted"; },
    async requestPermission() { return "granted"; },
    async getFileHandle(name, { create = false } = {}) {
      if (!files.has(name)) {
        if (!create) throw missingFile();
        files.set(name, "");
      }
      return makeFileHandle(name);
    },
    async *entries() {
      for (const name of files.keys()) yield [name, makeFileHandle(name)];
    },
    async removeEntry(name) {
      if (!files.delete(name)) throw missingFile();
    },
  };
}

test("reads and edits text files only inside the chosen folder", async () => {
  const folder = createMemoryFolder({ "notes.txt": "old line", "photo.jpg": "image bytes" });
  let pickerMode;
  const access = createAssistantFileAccess({
    directoryPicker: async (options) => {
      pickerMode = options.mode;
      return folder;
    },
    confirmAction: () => true,
  });

  assert.equal(await access.connectFolder(), "Picked folder");
  assert.equal(pickerMode, "readwrite");
  assert.match(await access.handleRequest("list files"), /notes\.txt[\s\S]*photo\.jpg/);
  assert.match(await access.handleRequest('read file "notes.txt"'), /old line/);
  assert.match(await access.handleRequest("edit file notes.txt replace old line with new line"), /Updated "notes\.txt" locally/);
  assert.equal(folder.files.get("notes.txt"), "new line");
  assert.match(await access.handleRequest("read file photo.jpg"), /text files only/);
});

test("creates, renames, and deletes files with overwrite and delete confirmation", async () => {
  const folder = createMemoryFolder({ "draft.txt": "draft" });
  let confirmed = false;
  const access = createAssistantFileAccess({
    directoryPicker: async () => folder,
    confirmAction: () => confirmed,
  });
  await access.connectFolder();

  assert.match(await access.handleRequest('create file "new notes.md" with hello'), /Created "new notes\.md"/);
  assert.equal(folder.files.get("new notes.md"), "hello");
  assert.match(await access.handleRequest("create file draft.txt with replacement"), /Cancelled/);
  assert.equal(folder.files.get("draft.txt"), "draft");

  assert.match(await access.handleRequest("rename file draft.txt to archived.txt"), /Renamed/);
  assert.equal(folder.files.has("draft.txt"), false);
  assert.equal(folder.files.get("archived.txt"), "draft");
  assert.match(await access.handleRequest("delete file archived.txt"), /Cancelled/);
  assert.equal(folder.files.has("archived.txt"), true);

  confirmed = true;
  assert.match(await access.handleRequest("delete file archived.txt"), /Deleted/);
  assert.equal(folder.files.has("archived.txt"), false);
});

test("keeps file commands local and rejects paths outside the chosen folder", async () => {
  const access = createAssistantFileAccess({ directoryPicker: async () => createMemoryFolder() });
  assert.equal(access.isFileCommand("read file ../secret.txt"), true);
  assert.match(await access.handleRequest("read file ../secret.txt"), /folder.*choose/i);

  await access.connectFolder();
  assert.match(await access.handleRequest("read file ../secret.txt"), /valid filename/i);
  assert.equal(access.isFileCommand("what is this app?"), false);
});
