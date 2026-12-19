
export function setupEditorAssistant({
  setMode,
  getMode,
  choosePhoto,
  loadPhoto,
  applyPhotoPrompt,
  hasPhoto,
  autoEdit,
  removeBackground,
  downloadPhoto,
  setBackgroundColor,
  openGuide
}) {
  const panel = document.querySelector("#assistantPanel");
  const launcher = document.querySelector("#assistantLauncher");
  const guideButton = document.querySelector("#assistantGuideBtn");
  const photoButton = document.querySelector("#assistantPhotoBtn");
  const messages = document.querySelector("#assistantMessages");
  const form = document.querySelector("#assistantForm");
  const input = document.querySelector("#assistantInput");
  const imageInput = document.querySelector("#assistantImageInput");
  const attachButton = document.querySelector("#assistantAttachBtn");

  const replyIndex = new Map();
  const previousReplies = new Map();
  const chatHistory = [];

  let attachedPhotoUrl = null;
  let hasChatPhoto = false;

  const API_URL = "https://bajigar-backend.onrender.com/api/chat";

  function explainChatError(error) {
    if (error instanceof TypeError) {
      return "Chat service se connect nahi ho paya. Internet aur backend status check karein.";
    }

    return error instanceof Error
      ? error.message
      : "Gemini is temporarily unavailable.";
  }

  photoButton.addEventListener("click", choosePhoto);
  attachButton.addEventListener("click", () => imageInput.click());

  const replies = {
    hello: [
      "नमस्ते! बताइए, आज फोटो पर काम करना है या passport sheet बनानी है?",
      "हेलो! मैं यहीं हूं। फोटो सुधारनी है, background बदलना है या image resize करनी है?",
      "नमस्ते! अपना काम बताइए, मैं editor में सही जगह खोल दूंगा।"
    ],

    help: [
      "Photo Editor में photo upload करके Auto Edit, crop, background और light/color सुधारें। Passport Size में A4 sheets बनाएं।",
      "तीन काम यहां मिलेंगे: Photo Editor, Passport Size और Image Resizer।",
      "मैं Photo, Passport Size और Image Resizer workflows समझा सकता हूं।"
    ],

    photoHow: [
      "Photo Editor में Upload photo दबाकर फोटो चुनें। Auto Edit से light और color सुधरेंगे। Background हटाने या रंग बदलने के बाद Download Your Photo दबाएं।",
      "पहले फोटो upload करें। फिर Auto Edit या crop आजमाएं और पसंद आने पर Download Your Photo चुनें।"
    ],

    needPhoto: [
      "हां, पहले एक photo upload कर दीजिए। फिर मैं Auto Edit चला दूंगा।",
      "फोटो अभी loaded नहीं है। Photo Editor से image चुनें और मैं आगे का edit कर दूंगा।"
    ],

    photoEdited: [
      "हो गया! फोटो की framing, brightness और color balance कर दिए हैं।",
      "आपकी photo पर Auto Edit लगा दिया है। Preview check करें और पसंद आने पर download कर लें।"
    ],

    photoExport: [
      "फोटो का download शुरू कर दिया है।",
      "तैयार! Edited photo download हो रही है।"
    ],

    backgroundRemoved: [
      "Background removal चल गया। अब color swatch चुनें।",
      "Subject को background से अलग कर दिया है। अब मनचाहा रंग चुन सकते हैं।"
    ],

    backgroundColor: [
      "Background का रंग {color} कर दिया।",
      "ठीक है, {color} background चुन लिया है।"
    ],

    passport: [
      "Passport Size में Upload photos दबाकर तस्वीरें चुनें। Photo size और copies सेट करें, फिर Generate A4 pages दबाएं।",
      "पहले Passport Size tab में photos जोड़ें। फिर size, copies और spacing ठीक करके A4 pages generate करें।"
    ],

    unclear: [
      "थोड़ा और बताइए। आप किस file या edit की बात कर रहे हैं?",
      "मैं Photo Editor, Image Resizer और Passport Size के काम में मदद कर सकता हूं।"
    ]
  };

  function reply(topic, values = {}) {
    const options = replies[topic] || replies.unclear;

    let index = replyIndex.get(topic) || 0;

    if (
      options.length > 1 &&
      options[index % options.length] === previousReplies.get(topic)
    ) {
      index++;
    }

    const message = options[index % options.length];

    replyIndex.set(topic, index + 1);
    previousReplies.set(topic, message);

    return Object.entries(values).reduce(
      (text, [key, value]) =>
        text.replaceAll(`{${key}}`, String(value)),
      message
    );
  }

  // AI CHAT - RENDER BACKEND
  async function askGemini(prompt, fallback = "", editorContext = "") {
    const messagesToSend = [
      ...chatHistory,
      {
        role: "user",
        content: prompt
      }
    ].slice(-12);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: messagesToSend,
          editorContext
        })
      });

      let result;

      try {
        result = await response.json();
      } catch {
        throw new Error("Chat server returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(
          result.error || `Chat request failed (${response.status}).`
        );
      }

      if (
        typeof result.reply !== "string" ||
        !result.reply.trim()
      ) {
        throw new Error("Gemini returned an empty answer.");
      }

      chatHistory.push(
        {
          role: "user",
          content: prompt
        },
        {
          role: "assistant",
          content: result.reply
        }
      );

      if (chatHistory.length > 12) {
        chatHistory.splice(
          0,
          chatHistory.length - 12
        );
      }

      return result.reply;

    } catch (error) {
      if (fallback) {
        return `${fallback}\n\n${explainChatError(error)}`;
      }

      throw error;
    }
  }

  function addMessage(text, kind) {
    const message = document.createElement("p");

    message.className = `assistant-message ${kind}`;
    message.textContent = text;

    messages.append(message);
    messages.scrollTop = messages.scrollHeight;
  }

  function addPhotoMessage(file) {
    if (attachedPhotoUrl) {
      URL.revokeObjectURL(attachedPhotoUrl);
    }

    messages
      .querySelector(".assistant-photo-message")
      ?.remove();

    attachedPhotoUrl = URL.createObjectURL(file);
    hasChatPhoto = true;

    const message = document.createElement("figure");
    message.className =
      "assistant-message user assistant-photo-message";

    const image = document.createElement("img");
    image.src = attachedPhotoUrl;
    image.alt = `Photo attached: ${file.name}`;

    const details = document.createElement("figcaption");
    details.textContent =
      `${file.name} · photo stays on this device`;

    const removeButton = document.createElement("button");

    removeButton.type = "button";
    removeButton.className = "assistant-photo-remove";
    removeButton.setAttribute(
      "aria-label",
      "Remove attached photo from chat"
    );

    removeButton.textContent = "×";

    removeButton.addEventListener("click", () => {
      hasChatPhoto = false;

      URL.revokeObjectURL(attachedPhotoUrl);
      attachedPhotoUrl = null;

      message.remove();
    });

    message.append(
      image,
      details,
      removeButton
    );

    messages.append(message);
    messages.scrollTop = messages.scrollHeight;
  }

  imageInput.addEventListener("change", async () => {
    const file = imageInput.files?.[0];

    imageInput.value = "";

    if (!file) return;

    const extension = file.name
      .split(".")
      .pop()
      ?.toLowerCase();

    const acceptedExtensions = [
      "jpg",
      "jpeg",
      "png",
      "webp"
    ];

    const acceptedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (
      !acceptedExtensions.includes(extension) ||
      (file.type && !acceptedTypes.includes(file.type))
    ) {
      addMessage(
        "JPG, PNG, ya WEBP photo select karein.",
        "assistant"
      );
      return;
    }

    if (
      file.size === 0 ||
      file.size > 20 * 1024 * 1024
    ) {
      addMessage(
        "Photo empty hai ya 20 MB se badi hai. Chhoti photo choose karein.",
        "assistant"
      );
      return;
    }

    attachButton.disabled = true;

    try {
      await loadPhoto(file);
      addPhotoMessage(file);

    } catch (error) {
      addMessage(
        `Photo load nahi hui: ${explainChatError(error)}`,
        "assistant"
      );

    } finally {
      attachButton.disabled = false;
    }
  });

  function setOpen(open) {
    panel.hidden = !open;

    launcher.setAttribute(
      "aria-expanded",
      String(open)
    );

    if (open) input.focus();
  }

  function answerGuide(hasWords) {
    const asksAboutPassport = hasWords([
      "passport",
      "sheet",
      "पासपोर्ट",
      "शीट"
    ]);

    const asksAboutPhoto = hasWords([
      "photo",
      "image",
      "picture",
      "फोटो",
      "तस्वीर"
    ]);

    if (asksAboutPassport) {
      openGuide("bulk");
      return reply("passport");
    }

    if (asksAboutPhoto) {
      openGuide("single");
      return reply("photoHow");
    }

    openGuide(getMode());
    return reply("help");
  }

  function colorForPrompt(prompt) {
    const colors = [
      {
        words: ["light blue", "आसमानी"],
        color: "#dcecff"
      },
      {
        words: ["white", "सफेद"],
        color: "#ffffff"
      },
      {
        words: ["blue", "नीला"],
        color: "#2563eb"
      },
      {
        words: ["red", "लाल"],
        color: "#e5484d"
      },
      {
        words: ["gray", "grey", "ग्रे"],
        color: "#e5e7eb"
      },
      {
        words: ["black", "काला"],
        color: "#171b24"
      }
    ];

    return colors.find(({ words }) =>
      words.some(word => prompt.includes(word))
    );
  }

  async function handlePrompt(rawPrompt) {
    const prompt = rawPrompt.trim().toLowerCase();

    if (!prompt) return;

    const hasWords = words =>
      words.some(word => prompt.includes(word));

    const respond = (fallback, editorContext = "") =>
      askGemini(
        rawPrompt.trim(),
        fallback,
        editorContext
      );

    if (
      hasWords([
        "help",
        "guide",
        "how to",
        "how do i",
        "how can i",
        "show me how",
        "step by step",
        "what can you do",
        "commands",
        "मदद",
        "गाइड",
        "कैसे",
        "क्या कर सकते"
      ])
    ) {
      return answerGuide(hasWords);
    }

    const localPhotoEdit = await applyPhotoPrompt(rawPrompt);

    if (localPhotoEdit) {
      return localPhotoEdit;
    }

    if (
      hasWords([
        "export",
        "download",
        "save",
        "निर्यात",
        "डाउनलोड",
        "सेव"
      ])
    ) {
      setMode("single");

      if (!hasPhoto()) {
        return reply("needPhoto");
      }

      downloadPhoto();

      return reply("photoExport");
    }

    if (
      hasWords([
        "remove",
        "erase",
        "हटाओ",
        "हटाना",
        "मिटाओ"
      ]) &&
      hasWords([
        "background",
        "बैकग्राउंड",
        "पृष्ठभूमि"
      ])
    ) {
      setMode("single");

      if (!hasPhoto()) {
        return reply("needPhoto");
      }

      await removeBackground();

      return reply("backgroundRemoved");
    }

    const color = colorForPrompt(prompt);

    if (
      color &&
      hasWords([
        "background",
        "बैकग्राउंड",
        "पृष्ठभूमि",
        "color",
        "colour",
        "रंग"
      ])
    ) {
      setMode("single");

      setBackgroundColor(color.color);

      return reply("backgroundColor", {
        color: color.words[0]
      });
    }

    if (
      hasWords([
        "auto",
        "enhance",
        "improve",
        "fix",
        "बेहतर",
        "सुधार",
        "ऑटो"
      ]) &&
      hasWords([
        "photo",
        "image",
        "picture",
        "फोटो",
        "तस्वीर"
      ])
    ) {
      setMode("single");

      if (!hasPhoto()) {
        return reply("needPhoto");
      }

      autoEdit();

      return reply("photoEdited");
    }

    if (
      hasChatPhoto &&
      hasWords([
        "photo",
        "image",
        "picture",
        "this",
        "it",
        "isme",
        "इसमें"
      ])
    ) {
      return "Photo aapke device par safe hai. Main ise visually analyze nahi karta, lekin Auto Edit, Enhance, brightness, contrast, saturation, crop, rotate, flip aur background edits laga sakta hoon.";
    }

    if (
      hasWords([
        "photo",
        "image",
        "picture",
        "फोटो",
        "तस्वीर"
      ])
    ) {
      setMode("single");

      return respond(
        "Photo Editor खोल दिया। यहां crop, Auto Edit, background removal और print-ready download कर सकते हैं। क्या बदलना है?",
        "Photo Editor is open."
      );
    }

    if (
      hasWords([
        "passport",
        "sheet",
        "पासपोर्ट"
      ])
    ) {
      setMode("bulk");

      return respond(
        reply("passport"),
        "Passport Size workspace is open."
      );
    }

    if (
      /^(hi|hello|hey)\b/.test(prompt) ||
      hasWords(["नमस्ते", "हेलो"])
    ) {
      return respond(reply("hello"));
    }

    if (hasChatPhoto) {
      return "Photo chat me attach hai aur device par hi rahegi. Try karein: enhance, brighter, contrast 120%, rotate left, ya remove background.";
    }

    return askGemini(rawPrompt.trim());
  }

  launcher.addEventListener("click", () => {
    setOpen(panel.hidden);
  });

  guideButton.addEventListener("click", () => {
    setOpen(true);
    openGuide(getMode());
  });

  document
    .querySelector("#assistantCloseBtn")
    .addEventListener("click", () => {
      setOpen(false);
    });

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const prompt = input.value.trim();

    if (!prompt) return;

    addMessage(prompt, "user");

    input.value = "";

    const thinking = document.createElement("p");

    thinking.className = "assistant-message assistant";
    thinking.textContent = "सोच रहा हूं…";

    messages.append(thinking);
    messages.scrollTop = messages.scrollHeight;

    const sendButton = form.querySelector(
      "button[type='submit']"
    );

    input.disabled = true;
    sendButton.disabled = true;

    try {
      thinking.textContent = await handlePrompt(prompt);

    } catch (error) {
      thinking.textContent =
        `अभी जवाब नहीं मिल पाया: ${explainChatError(error)} थोड़ी देर बाद फिर कोशिश करें।`;

    } finally {
      input.disabled = false;
      sendButton.disabled = false;
      input.focus();
    }

    messages.scrollTop = messages.scrollHeight;
  });

  addMessage(
    "Photo attach karke boliye: enhance, make it brighter, contrast 120%, rotate left ya remove background. Edits aapke device par apply honge.",
    "assistant"
  );
}
