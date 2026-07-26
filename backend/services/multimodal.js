/**
 * AutoGenesis Multimodal Helper Service
 * Converts raw prompt text with embedded image Data URLs and file attachments
 * into OpenRouter multimodal content arrays for Vision-capable LLMs.
 */

function buildMultimodalMessage(rawPrompt) {
  if (!rawPrompt || typeof rawPrompt !== "string") {
    return rawPrompt || "";
  }

  // Regex to find Base64 Data URL images (e.g. data:image/png;base64,...)
  const imageRegex = /data:image\/[a-zA-Z0-9+.-]+;base64,[a-zA-Z0-9+/=]+/g;
  const imageMatches = rawPrompt.match(imageRegex);

  if (!imageMatches || imageMatches.length === 0) {
    return rawPrompt; // Standard text prompt
  }

  let cleanText = rawPrompt;
  const contentParts = [];

  imageMatches.forEach((dataUrl, index) => {
    cleanText = cleanText.replace(dataUrl, `[Attached Image ${index + 1}]`);
    contentParts.push({
      type: "image_url",
      image_url: {
        url: dataUrl,
      },
    });
  });

  contentParts.unshift({
    type: "text",
    text: cleanText.trim(),
  });

  return contentParts;
}

module.exports = {
  buildMultimodalMessage,
};
