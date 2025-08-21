// popup.js - Handles popup UI interactions and communication with background script

document.addEventListener("DOMContentLoaded", function () {
  const captureBtn = document.getElementById("captureBtn");
  const quickCaptureBtn = document.getElementById("quickCaptureBtn");
  const optionsBtn = document.getElementById("optionsBtn");
  const statusDiv = document.getElementById("status");

  // Initialize popup
  init();

  async function init() {
    // Check if server URL is configured
    const result = await chrome.storage.sync.get(["serverUrl"]);
    if (!result.serverUrl) {
      showStatus("Please configure server URL in Options first", "error");
      captureBtn.disabled = true;
      quickCaptureBtn.disabled = true;
    }
  }

  // Handle quick capture button click
  quickCaptureBtn.addEventListener("click", async function () {
    try {
      quickCaptureBtn.disabled = true;
      showStatus("Capturing visible page...", "info");

      // Get current active tab
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab) {
        throw new Error("No active tab found");
      }

      // Inject content script if not already available (needed for confirmation modal)
      let contentScriptReady = false;
      try {
        const response = await chrome.tabs.sendMessage(tab.id, {
          action: "ping",
        });
        contentScriptReady = response && response.success;
      } catch (error) {
        console.log("Content script not ready, will inject");
      }

      if (!contentScriptReady) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content.js"],
        });
        // Wait a bit for injection to complete
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      // Get viewport dimensions for full page capture
      const viewportInfo = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => ({
          width: window.innerWidth,
          height: window.innerHeight,
          scrollX: window.scrollX,
          scrollY: window.scrollY,
          devicePixelRatio: window.devicePixelRatio || 1,
        }),
      });

      const viewport = viewportInfo[0].result;

      // Create selection data for full viewport
      const fullPageSelection = {
        x: 0,
        y: 0,
        width: viewport.width,
        height: viewport.height,
        devicePixelRatio: viewport.devicePixelRatio,
      };

      console.log("Quick capture selection:", fullPageSelection);

      // Send capture request to background script
      const response = await chrome.runtime.sendMessage({
        action: "captureSelection",
        selection: fullPageSelection,
        tabId: tab.id,
      });

      if (response && response.success) {
        showStatus("Full page captured successfully!", "success");
        setTimeout(() => window.close(), 2000);
      } else {
        throw new Error(response?.error || "Quick capture failed");
      }
    } catch (error) {
      console.error("Error in quick capture:", error);
      showStatus(`Quick capture failed: ${error.message}`, "error");
      quickCaptureBtn.disabled = false;
    }
  });

  // Handle capture button click
  captureBtn.addEventListener("click", async function () {
    try {
      captureBtn.disabled = true;
      showStatus("Activating selection mode...", "info");

      // Get current active tab
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab) {
        throw new Error("No active tab found");
      }

      // Check if content script is already available
      let contentScriptReady = false;
      try {
        const response = await chrome.tabs.sendMessage(tab.id, {
          action: "ping",
        });
        contentScriptReady = response && response.success;
      } catch (error) {
        console.log("Content script not ready, will inject");
      }

      if (!contentScriptReady) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content.js"],
        });
        // Wait a bit for injection to complete
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      // Send message to content script to start selection
      const response = await chrome.tabs.sendMessage(tab.id, {
        action: "startSelection",
      });

      console.log("Content script response:", response);

      if (response && response.success) {
        showStatus(
          "Selection mode activated. Draw rectangle on page.",
          "success",
        );
        // Close popup to allow user interaction with page
        setTimeout(() => window.close(), 1500);
      } else {
        throw new Error(
          `Failed to activate selection mode: ${response?.error || "Unknown error"}`,
        );
      }
    } catch (error) {
      console.error("Error starting capture:", error);
      showStatus(`Error: ${error.message}`, "error");
      captureBtn.disabled = false;

      // Try to cancel any active selection on error
      try {
        await chrome.tabs.sendMessage(tab.id, { action: "cancelSelection" });
      } catch (cancelError) {
        console.log("Could not cancel selection:", cancelError.message);
      }
    }
  });

  // Handle options button click
  optionsBtn.addEventListener("click", function () {
    // Open options page
    chrome.runtime.openOptionsPage();
    window.close();
  });

  // Listen for messages from background script
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "captureComplete") {
      if (message.success) {
        const successMessage =
          message.message || "Screenshot captured and sent successfully!";
        showStatus(successMessage, "success");
      } else {
        showStatus(`Capture failed: ${message.error}`, "error");
      }
      captureBtn.disabled = false;
      quickCaptureBtn.disabled = false;
    } else if (message.action === "captureError") {
      showStatus(`Error: ${message.error}`, "error");
      captureBtn.disabled = false;
      quickCaptureBtn.disabled = false;
    }
  });

  // Utility function to show status messages
  function showStatus(message, type) {
    statusDiv.textContent = message;
    statusDiv.className = `status ${type}`;
    statusDiv.style.display = "block";

    // Auto-hide success messages after 3 seconds
    if (type === "success") {
      setTimeout(() => {
        statusDiv.style.display = "none";
      }, 3000);
    }
  }

  // Handle storage changes (when server URL is updated)
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === "sync" && changes.serverUrl) {
      if (changes.serverUrl.newValue) {
        captureBtn.disabled = false;
        quickCaptureBtn.disabled = false;
        showStatus("Server URL configured", "success");
      } else {
        captureBtn.disabled = true;
        quickCaptureBtn.disabled = true;
        showStatus("Server URL removed", "error");
      }
    }
  });
});

// Handle any unhandled promise rejections
window.addEventListener("unhandledrejection", function (event) {
  console.error("Unhandled promise rejection:", event.reason);
});
