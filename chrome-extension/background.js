// background.js - Service worker for screenshot capture and upload functionality

// Global variables for managing capture state
let captureState = {
  isCapturing: false,
  tabId: null,
  selection: null,
};

// Initialize background script
chrome.runtime.onInstalled.addListener(() => {
  console.log("Screenshot Capture Extension installed");

  // Set default storage values if they don't exist
  chrome.storage.sync.get(["serverUrl"], (result) => {
    if (!result.serverUrl) {
      console.log("No server URL configured");
    }
  });
});

// Listen for messages from popup and content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Background received message:", message, "from sender:", sender);

  switch (message.action) {
    case "captureSelection":
      console.log("Processing captureSelection with data:", message.selection);
      // Use tabId from message if provided (for quick capture), otherwise from sender
      const tabId = message.tabId || sender.tab?.id;
      if (!tabId) {
        console.error("No tab ID available for capture");
        sendResponse({ success: false, error: "No tab ID available" });
        return;
      }

      handleCaptureSelection(message.selection, tabId)
        .then((result) => {
          console.log("captureSelection completed successfully:", result);
          sendResponse(result);
        })
        .catch((error) => {
          console.error("captureSelection failed:", error);
          sendResponse({ success: false, error: error.message });
        });
      return true; // Keep message channel open for async response

    case "captureCancel":
      console.log("Processing captureCancel");
      handleCaptureCancel(sender.tab.id);
      sendResponse({ success: true });
      break;

    case "ping":
      console.log("Ping received from background");
      sendResponse({ success: true, message: "pong" });
      break;

    case "settingsUpdated":
      console.log("Settings updated:", message.serverUrl);
      handleSettingsUpdated(message.serverUrl);
      sendResponse({ success: true });
      break;

    case "settingsCleared":
      console.log("Settings cleared");
      handleSettingsCleared();
      sendResponse({ success: true });
      break;

    default:
      console.log("Unknown action:", message.action);
      sendResponse({ success: false, error: "Unknown action" });
  }
});

// Handle screenshot capture request
async function handleCaptureSelection(selection, tabId) {
  try {
    console.log("Starting capture process...", selection);

    // Validate selection data
    if (!selection || !selection.width || !selection.height) {
      throw new Error("Invalid selection data");
    }

    // Update capture state
    captureState = {
      isCapturing: true,
      tabId: tabId,
      selection: selection,
    };

    // Show loading indicator in content script
    try {
      await chrome.tabs.sendMessage(tabId, {
        action: "showLoading",
        message: "Capturing screenshot...",
      });
    } catch (error) {
      console.log("Could not show loading indicator:", error.message);
    }

    // Capture the visible tab
    const screenshotUrl = await captureTab(tabId);

    // Crop the screenshot to selection area
    const croppedImageBlob = await cropImage(screenshotUrl, selection, tabId);

    // Get server URL from storage
    const serverUrl = await getServerUrl();
    if (!serverUrl) {
      throw new Error(
        "Server URL not configured. Please set it in the options page.",
      );
    }

    // Check if confirmation is enabled
    const settings = await chrome.storage.sync.get(['enableConfirmation']);
    const confirmationEnabled = settings.enableConfirmation !== false; // Default to true

    if (confirmationEnabled) {
      // Show preview modal with confirmation
      try {
        await chrome.tabs.sendMessage(tabId, {
          action: "showLoading",
          message: "Preparing preview...",
        });
      } catch (error) {
        console.log("Could not show preview message:", error.message);
      }

      // Convert blob to data URL for preview
      const previewDataUrl = await blobToDataUrl(croppedImageBlob);

      // Show confirmation modal with preview
      const confirmationResult = await showConfirmationModal(tabId, previewDataUrl, croppedImageBlob.size);

      if (!confirmationResult.confirmed) {
        // User cancelled the upload
        try {
          await chrome.tabs.sendMessage(tabId, {
            action: "showSuccess",
            message: "Upload cancelled by user",
          });
        } catch (error) {
          console.log("Could not show cancellation message:", error.message);
        }
        console.log("Upload cancelled by user");
        return { success: true, cancelled: true };
      }
    } else {
      console.log("Confirmation disabled, proceeding with direct upload");
    }

    // Show upload message
    try {
      await chrome.tabs.sendMessage(tabId, {
        action: "showLoading",
        message: "Uploading screenshot...",
      });
    } catch (error) {
      console.log("Could not show upload message:", error.message);
    }

    // Upload the cropped image
    const uploadResult = await uploadImage(croppedImageBlob, serverUrl);

    // Notify content script of success
    try {
      const successMessage = `Screenshot uploaded successfully! Size: ${Math.round(croppedImageBlob.size / 1024)}KB`;
      await chrome.tabs.sendMessage(tabId, {
        action: "showSuccess",
        message: successMessage,
      });
    } catch (error) {
      console.log("Could not show success message:", error.message);
    }

    // Notify popup of success
    try {
      chrome.runtime.sendMessage({
        action: "captureComplete",
        success: true,
        uploadResult: uploadResult,
        message: `Screenshot uploaded successfully! Server responded with status ${uploadResult.status}`,
      });
    } catch (error) {
      console.log("Could not notify popup:", error.message);
    }

    console.log("Capture process completed successfully");
    return { success: true, result: uploadResult };
  } catch (error) {
    console.error("Capture process failed:", error);

    // Show error in content script
    try {
      await chrome.tabs.sendMessage(tabId, {
        action: "showError",
        message: `Error: ${error.message}`,
      });
    } catch (contentError) {
      console.log("Could not show error message:", contentError.message);
    }

    // Notify popup of error
    try {
      chrome.runtime.sendMessage({
        action: "captureComplete",
        success: false,
        error: error.message,
      });
    } catch (popupError) {
      console.log("Could not notify popup of error:", popupError.message);
    }

    throw error;
  } finally {
    // Reset capture state
    captureState = {
      isCapturing: false,
      tabId: null,
      selection: null,
    };
  }
}

// Handle capture cancellation
function handleCaptureCancel(tabId) {
  console.log("Capture canceled by user");

  // Reset capture state
  captureState = {
    isCapturing: false,
    tabId: null,
    selection: null,
  };

  // Notify popup
  try {
    chrome.runtime.sendMessage({
      action: "captureComplete",
      success: false,
      error: "Capture canceled by user",
    });
  } catch (error) {
    console.log("Could not notify popup of cancellation:", error.message);
  }
}

// Capture screenshot of the visible tab
async function captureTab(tabId) {
  try {
    console.log("Capturing visible tab:", tabId);

    // Get tab info first to ensure it's active
    const tab = await chrome.tabs.get(tabId);
    console.log("Tab info:", tab);

    if (!tab.active) {
      // Try to activate the tab first
      await chrome.tabs.update(tabId, { active: true });
      console.log("Tab activated");
      // Wait a moment for tab to become fully active
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    // Capture the visible area of the tab
    const screenshotUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: "png",
      quality: 100,
    });

    console.log(
      "Tab captured successfully, data URL length:",
      screenshotUrl.length,
    );
    return screenshotUrl;
  } catch (error) {
    console.error("Failed to capture tab:", error);
    throw new Error(
      `Failed to capture screenshot: ${error.message}. Make sure the tab is active and visible.`,
    );
  }
}

// Crop the captured image to the selected area using content script
async function cropImage(screenshotUrl, selection, tabId) {
  try {
    console.log("Starting image crop process via content script...");
    console.log("Selection area:", selection);

    // Inject cropping script into the content page
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ["crop-image.js"],
    });

    // Send cropping request to content script
    const response = await chrome.tabs.sendMessage(tabId, {
      action: "cropImage",
      screenshotUrl: screenshotUrl,
      selection: selection,
    });

    if (!response || !response.success) {
      throw new Error(response?.error || "Content script cropping failed");
    }

    console.log("Image cropped successfully via content script");
    console.log("Cropped blob size:", response.blob.size, "bytes");

    // Convert base64 back to blob if needed
    if (typeof response.blob === "string") {
      // If response is base64 data URL
      const base64Response = await fetch(response.blob);
      return await base64Response.blob();
    }

    return response.blob;
  } catch (error) {
    console.error("Error cropping image via content script:", error);

    // Fallback: try simple crop without canvas (just return original)
    console.warn("Falling back to original image without cropping");
    try {
      const response = await fetch(screenshotUrl);
      const originalBlob = await response.blob();
      console.log(
        "Returning original image, size:",
        originalBlob.size,
        "bytes",
      );
      return originalBlob;
    } catch (fallbackError) {
      console.error("Fallback also failed:", fallbackError);
      throw new Error("Failed to process image: " + error.message);
    }
  }
}

// Upload image to server
async function uploadImage(imageBlob, serverUrl) {
  try {
    console.log("Uploading image to:", serverUrl);
    console.log("Image size:", imageBlob.size, "bytes");
    console.log("Image type:", imageBlob.type);

    // Create FormData for multipart upload
    const formData = new FormData();
    formData.append("screenshot", imageBlob, `screenshot-${Date.now()}.png`);

    // Add additional metadata
    formData.append("timestamp", new Date().toISOString());
    formData.append("extension", "screenshot-capture-extension");
    formData.append("version", "1.0");

    console.log("FormData created, starting upload...");

    // Upload with fetch
    const response = await fetch(serverUrl, {
      method: "POST",
      body: formData,
      // Don't set Content-Type header, let browser set it with boundary
    });

    console.log("Upload response status:", response.status);
    console.log("Upload response headers:", response.headers);

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      console.error("Server error response:", errorText);
      throw new Error(`Server responded with ${response.status}: ${errorText}`);
    }

    // Try to parse response as JSON, fallback to text
    let result;
    const contentType = response.headers.get("content-type");

    if (contentType && contentType.includes("application/json")) {
      result = await response.json();
    } else {
      result = await response.text();
    }

    console.log("Upload successful:", result);
    return {
      success: true,
      status: response.status,
      response: result,
      uploadedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Upload failed:", error);

    // Provide more specific error messages
    if (error.name === "TypeError" && error.message.includes("fetch")) {
      throw new Error(
        "Network error: Could not reach server. Check your internet connection and server URL.",
      );
    } else if (error.message.includes("CORS")) {
      throw new Error(
        "CORS error: Server does not allow requests from this extension. Contact your server administrator.",
      );
    } else if (error.message.includes("413")) {
      throw new Error(
        "Image too large: Server rejected the upload because the file is too big.",
      );
    } else if (error.message.includes("500")) {
      throw new Error(
        "Server error: The server encountered an internal error while processing the upload.",
      );
    } else {
      throw new Error(`Upload failed: ${error.message}`);
    }
  }
}

// Get server URL from storage
async function getServerUrl() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(["serverUrl"], (result) => {
      resolve(result.serverUrl || null);
    });
  });
}

// Convert blob to data URL
async function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Show confirmation modal with preview
async function showConfirmationModal(tabId, imageDataUrl, imageSize) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Confirmation timeout"));
    }, 30000); // 30 second timeout

    // Send message to content script to show confirmation modal
    chrome.tabs.sendMessage(tabId, {
      action: "showConfirmation",
      imageDataUrl: imageDataUrl,
      imageSize: imageSize
    }, (response) => {
      clearTimeout(timeout);
      if (chrome.runtime.lastError) {
        reject(new Error("Failed to show confirmation modal"));
        return;
      }
      resolve(response);
    });
  });
}

// Handle settings updates
function handleSettingsUpdated(serverUrl) {
  console.log("Settings updated, server URL:", serverUrl);

  // Could perform validation or other tasks here
  // For now, just log the update
}

// Handle settings cleared
function handleSettingsCleared() {
  console.log("Settings cleared");

  // Could perform cleanup tasks here
  // For now, just log the action
}

// Utility function to create notification (optional)
async function createNotification(title, message, type = "basic") {
  try {
    await chrome.notifications.create({
      type: type,
      iconUrl: "icons/icon48.png",
      title: title,
      message: message,
    });
  } catch (error) {
    console.log("Could not create notification:", error.message);
  }
}

// Handle tab updates - cleanup if tab is closed during capture
chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
  if (captureState.isCapturing && captureState.tabId === tabId) {
    console.log("Capture tab was closed, resetting state");
    captureState = {
      isCapturing: false,
      tabId: null,
      selection: null,
    };
  }
});

// Handle extension startup
chrome.runtime.onStartup.addListener(() => {
  console.log("Extension started up");

  // Reset any capture state
  captureState = {
    isCapturing: false,
    tabId: null,
    selection: null,
  };
});

// Handle extension suspend/resume
chrome.runtime.onSuspend.addListener(() => {
  console.log("Extension suspending, cleaning up...");

  // Reset capture state
  captureState = {
    isCapturing: false,
    tabId: null,
    selection: null,
  };
});

// Export functions for debugging (remove in production)
if (typeof globalThis !== "undefined") {
  globalThis.screenshotExtensionBackground = {
    captureState,
    getServerUrl,
    handleCaptureSelection,
  };
}

console.log("Background script loaded successfully");
