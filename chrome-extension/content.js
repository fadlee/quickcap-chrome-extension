// content.js - Handles selection UI overlay and communication with background script

(function () {
  "use strict";

  // Global variables for selection functionality
  let isSelectionActive = false;
  let selectionOverlay = null;
  let selectionBox = null;
  let startX = 0;
  let startY = 0;
  let isDrawing = false;
  let selectionData = null;

  // CSS styles for the selection overlay
  const overlayStyles = `
        #screenshot-selection-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background-color: rgba(0, 0, 0, 0.3);
            z-index: 2147483647;
            cursor: crosshair;
            user-select: none;
        }

        #screenshot-selection-box {
            position: absolute;
            border: 2px dashed #4CAF50;
            background-color: rgba(76, 175, 80, 0.1);
            pointer-events: none;
            display: none;
        }

        #screenshot-selection-overlay::before {
            content: 'Click and drag to select area for screenshot';
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background-color: rgba(0, 0, 0, 0.8);
            color: white;
            padding: 10px 20px;
            border-radius: 4px;
            font-family: Arial, sans-serif;
            font-size: 14px;
            z-index: 2147483648;
        }
    `;

  // Initialize content script
  function init() {
    // Add styles to the page
    addStyles();

    // Listen for messages from popup/background
    chrome.runtime.onMessage.addListener(handleMessage);
  }

  // Add CSS styles to the page
  function addStyles() {
    if (!document.getElementById("screenshot-extension-styles")) {
      const style = document.createElement("style");
      style.id = "screenshot-extension-styles";
      style.textContent = overlayStyles;
      document.head.appendChild(style);
    }
  }

  // Handle messages from popup and background script
  function handleMessage(message, sender, sendResponse) {
    console.log("Content script received message:", message);

    switch (message.action) {
      case "ping":
        sendResponse({ success: true, message: "Content script ready" });
        break;

      case "startSelection":
        try {
          startSelection();
          sendResponse({ success: true });
        } catch (error) {
          console.error("Error starting selection:", error);
          sendResponse({ success: false, error: error.message });
        }
        break;

      case "cancelSelection":
        try {
          cancelSelection();
          sendResponse({ success: true });
        } catch (error) {
          console.error("Error canceling selection:", error);
          sendResponse({ success: false, error: error.message });
        }
        break;

      case "showSuccess":
        try {
          showSuccessMessage(message.message || "Success!");
          sendResponse({ success: true });
        } catch (error) {
          console.error("Error showing success message:", error);
          sendResponse({ success: false, error: error.message });
        }
        break;

      case "showError":
        try {
          showErrorMessage(message.message || "An error occurred");
          sendResponse({ success: true });
        } catch (error) {
          console.error("Error showing error message:", error);
          sendResponse({ success: false, error: error.message });
        }
        break;

      case "showLoading":
        try {
          showLoadingMessage(message.message || "Processing...");
          sendResponse({ success: true });
        } catch (error) {
          console.error("Error showing loading message:", error);
          sendResponse({ success: false, error: error.message });
        }
        break;

      case "cropImage":
        handleImageCropping(message.screenshotUrl, message.selection)
          .then((result) => sendResponse(result))
          .catch((error) => {
            console.error("Error cropping image:", error);
            sendResponse({ success: false, error: error.message });
          });
        break;

      case "showConfirmation":
        showConfirmationModal(message.imageDataUrl, message.imageSize)
          .then((result) => sendResponse(result))
          .catch((error) => {
            console.error("Error showing confirmation modal:", error);
            sendResponse({ success: false, error: error.message });
          });
        break;

      default:
        sendResponse({ success: false, error: "Unknown action" });
    }

    return true; // Keep message channel open for async response
  }

  // Start the selection mode
  function startSelection() {
    if (isSelectionActive) {
      console.log("Selection already active, cleaning up first...");
      endSelection();
    }

    console.log("Starting selection mode...");

    // Clean up any existing overlays first
    removeOverlay();

    isSelectionActive = true;

    // Create overlay element
    createOverlay();

    // Add event listeners
    addEventListeners();
  }

  // Create the selection overlay
  function createOverlay() {
    // Remove existing overlay if any
    removeOverlay();

    // Create main overlay
    selectionOverlay = document.createElement("div");
    selectionOverlay.id = "screenshot-selection-overlay";
    selectionOverlay.className = "screenshot-extension-overlay";

    // Create selection box
    selectionBox = document.createElement("div");
    selectionBox.id = "screenshot-selection-box";
    selectionBox.className = "screenshot-extension-box";
    selectionOverlay.appendChild(selectionBox);

    // Add to page
    document.body.appendChild(selectionOverlay);

    // Prevent page scrolling while selecting
    document.body.style.overflow = "hidden";

    console.log("Overlay created successfully");
  }

  // Add event listeners for selection
  function addEventListeners() {
    selectionOverlay.addEventListener("mousedown", handleMouseDown);
    selectionOverlay.addEventListener("mousemove", handleMouseMove);
    selectionOverlay.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("keydown", handleKeyDown);
  }

  // Remove event listeners
  function removeEventListeners() {
    if (selectionOverlay) {
      selectionOverlay.removeEventListener("mousedown", handleMouseDown);
      selectionOverlay.removeEventListener("mousemove", handleMouseMove);
      selectionOverlay.removeEventListener("mouseup", handleMouseUp);
    }
    document.removeEventListener("keydown", handleKeyDown);
  }

  // Handle mouse down event (start drawing)
  function handleMouseDown(e) {
    e.preventDefault();

    isDrawing = true;

    // Get mouse position relative to viewport
    startX = e.clientX;
    startY = e.clientY;

    // Show selection box
    selectionBox.style.display = "block";
    selectionBox.style.left = startX + "px";
    selectionBox.style.top = startY + "px";
    selectionBox.style.width = "0px";
    selectionBox.style.height = "0px";
  }

  // Handle mouse move event (update selection)
  function handleMouseMove(e) {
    if (!isDrawing) return;

    e.preventDefault();

    const currentX = e.clientX;
    const currentY = e.clientY;

    // Calculate selection rectangle
    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);

    // Update selection box
    selectionBox.style.left = left + "px";
    selectionBox.style.top = top + "px";
    selectionBox.style.width = width + "px";
    selectionBox.style.height = height + "px";
  }

  // Handle mouse up event (complete selection)
  function handleMouseUp(e) {
    if (!isDrawing) return;

    e.preventDefault();
    isDrawing = false;

    const currentX = e.clientX;
    const currentY = e.clientY;

    // Calculate final selection rectangle
    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);

    // Validate selection size (minimum 10x10 pixels)
    if (width < 10 || height < 10) {
      console.log("Selection too small, canceling...");
      cancelSelection();
      return;
    }

    // Store selection data
    selectionData = {
      x: left,
      y: top,
      width: width,
      height: height,
      devicePixelRatio: window.devicePixelRatio || 1,
    };

    console.log("Selection completed:", selectionData);

    // Send selection data to background script
    chrome.runtime.sendMessage(
      {
        action: "captureSelection",
        selection: selectionData,
      },
      (response) => {
        console.log("Background script response:", response);
        if (!response || !response.success) {
          console.error("Failed to send selection to background script");
        }
      },
    );

    // Clean up
    endSelection();
  }

  // Handle keyboard events (ESC to cancel)
  function handleKeyDown(e) {
    if (e.key === "Escape" && isSelectionActive) {
      e.preventDefault();
      cancelSelection();
    }
  }

  // Cancel selection mode
  function cancelSelection() {
    console.log("Selection canceled");
    endSelection();

    // Notify background script
    chrome.runtime.sendMessage({
      action: "captureCancel",
    });
  }

  // End selection mode and cleanup
  function endSelection() {
    isSelectionActive = false;
    isDrawing = false;
    selectionData = null;

    // Remove event listeners
    removeEventListeners();

    // Remove overlay
    removeOverlay();

    // Restore page scrolling
    document.body.style.overflow = "";
  }

  // Remove overlay from page
  function removeOverlay() {
    // Remove by ID first (in case of duplicates)
    const existingOverlay = document.getElementById(
      "screenshot-selection-overlay",
    );
    if (existingOverlay) {
      existingOverlay.remove();
    }

    // Remove all overlays with class (backup cleanup)
    const existingOverlays = document.querySelectorAll(
      ".screenshot-extension-overlay",
    );
    existingOverlays.forEach((overlay) => overlay.remove());

    if (selectionOverlay) {
      try {
        selectionOverlay.remove();
      } catch (error) {
        console.log("Error removing overlay:", error);
      }
      selectionOverlay = null;
    }

    if (selectionBox) {
      selectionBox = null;
    }

    console.log("Overlay cleanup completed");
  }

  // Utility function to get element position
  function getElementPosition(element) {
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY,
      width: rect.width,
      height: rect.height,
    };
  }

  // Alternative selection method - highlight element on hover
  function enableElementSelection() {
    let highlightedElement = null;
    let highlightOverlay = null;

    function createHighlight(element) {
      removeHighlight();

      const rect = element.getBoundingClientRect();
      highlightOverlay = document.createElement("div");
      highlightOverlay.style.cssText = `
                position: fixed;
                top: ${rect.top}px;
                left: ${rect.left}px;
                width: ${rect.width}px;
                height: ${rect.height}px;
                border: 2px solid #4CAF50;
                background-color: rgba(76, 175, 80, 0.1);
                pointer-events: none;
                z-index: 2147483646;
            `;
      document.body.appendChild(highlightOverlay);
      highlightedElement = element;
    }

    function removeHighlight() {
      if (highlightOverlay) {
        highlightOverlay.remove();
        highlightOverlay = null;
        highlightedElement = null;
      }
    }

    function handleElementHover(e) {
      if (e.target !== selectionOverlay && e.target !== highlightOverlay) {
        createHighlight(e.target);
      }
    }

    function handleElementClick(e) {
      e.preventDefault();
      e.stopPropagation();

      if (highlightedElement) {
        const rect = highlightedElement.getBoundingClientRect();
        selectionData = {
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height,
          devicePixelRatio: window.devicePixelRatio || 1,
        };

        chrome.runtime.sendMessage({
          action: "captureSelection",
          selection: selectionData,
        });

        endSelection();
        removeHighlight();
      }
    }

    // This would be an alternative implementation for element-based selection
    // Currently using rectangle selection as primary method
  }

  // Handle extension context invalidation
  function handleContextInvalidation() {
    if (isSelectionActive) {
      endSelection();
    }
  }

  // Check if extension context is still valid
  function checkContextValidity() {
    try {
      chrome.runtime.sendMessage({ action: "ping" });
    } catch (error) {
      console.log("Extension context invalidated, cleaning up...");
      handleContextInvalidation();
    }
  }

  // Initialize the content script
  init();

  // Periodically check context validity
  setInterval(checkContextValidity, 1000);

  // Handle page unload
  window.addEventListener("beforeunload", function () {
    if (isSelectionActive) {
      endSelection();
    }
  });

  // Expose functions for debugging (remove in production)
  if (typeof window !== "undefined") {
    window.screenshotExtension = {
      startSelection,
      cancelSelection,
      isActive: () => isSelectionActive,
    };
  }

  // Handle image cropping request from background script
  async function handleImageCropping(screenshotUrl, selection) {
    try {
      console.log("Content script handling image cropping...");

      // Check if cropping utilities are available
      if (typeof window.cropScreenshotImage === "undefined") {
        throw new Error("Image cropping utilities not loaded");
      }

      // Try ImageBitmap method first if available
      let croppedBlob;
      if (
        typeof window.cropScreenshotImageBitmap !== "undefined" &&
        window.createImageBitmap
      ) {
        try {
          croppedBlob = await window.cropScreenshotImageBitmap(
            screenshotUrl,
            selection,
          );
          console.log("Image cropped successfully with ImageBitmap");
        } catch (imageBitmapError) {
          console.warn(
            "ImageBitmap cropping failed, falling back to canvas:",
            imageBitmapError.message,
          );
          croppedBlob = await window.cropScreenshotImage(
            screenshotUrl,
            selection,
          );
          console.log("Image cropped successfully with canvas fallback");
        }
      } else {
        // Use regular canvas method
        croppedBlob = await window.cropScreenshotImage(
          screenshotUrl,
          selection,
        );
        console.log("Image cropped successfully with canvas");
      }

      // Convert blob to data URL for transmission
      const dataUrl = await window.blobToDataUrl(croppedBlob);

      return {
        success: true,
        blob: dataUrl, // Send as data URL, will be converted back to blob in background
        size: croppedBlob.size,
        type: croppedBlob.type,
      };
    } catch (error) {
      console.error("Content script image cropping failed:", error);
      throw new Error("Content script cropping failed: " + error.message);
    }
  }

  // Show success message overlay
  function showSuccessMessage(message) {
    console.log("Showing success message:", message);
    showMessageOverlay(message, "success", 3000);
  }

  // Show error message overlay
  function showErrorMessage(message) {
    console.log("Showing error message:", message);
    showMessageOverlay(message, "error", 5000);
  }

  // Show loading message overlay
  function showLoadingMessage(message) {
    console.log("Showing loading message:", message);
    showMessageOverlay(message, "loading", 0); // 0 = don't auto-hide
  }

  // Show confirmation modal with image preview
  function showConfirmationModal(imageDataUrl, imageSize) {
    return new Promise((resolve) => {
      // Remove any existing confirmation modals
      const existingModals = document.querySelectorAll(".screenshot-confirmation-modal");
      existingModals.forEach(modal => modal.remove());

      const modal = document.createElement("div");
      modal.className = "screenshot-confirmation-modal";
      modal.style.cssText = `
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        background-color: rgba(0, 0, 0, 0.8) !important;
        z-index: 2147483647 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      `;

      const modalContent = document.createElement("div");
      modalContent.style.cssText = `
        background: white !important;
        border-radius: 12px !important;
        padding: 24px !important;
        max-width: 500px !important;
        max-height: 80vh !important;
        overflow-y: auto !important;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3) !important;
        text-align: center !important;
      `;

      const title = document.createElement("h3");
      title.textContent = "Confirm Screenshot Upload";
      title.style.cssText = `
        margin: 0 0 16px 0 !important;
        color: #333 !important;
        font-size: 20px !important;
        font-weight: 600 !important;
      `;

      const imageContainer = document.createElement("div");
      imageContainer.style.cssText = `
        margin: 16px 0 !important;
        border-radius: 8px !important;
        overflow: hidden !important;
        border: 1px solid #ddd !important;
      `;

      const image = document.createElement("img");
      image.src = imageDataUrl;
      image.style.cssText = `
        max-width: 100% !important;
        max-height: 300px !important;
        display: block !important;
        margin: 0 auto !important;
      `;

      const info = document.createElement("p");
      info.textContent = `Image size: ${Math.round(imageSize / 1024)}KB`;
      info.style.cssText = `
        margin: 12px 0 !important;
        color: #666 !important;
        font-size: 14px !important;
      `;

      const question = document.createElement("p");
      question.textContent = "Do you want to upload this screenshot?";
      question.style.cssText = `
        margin: 16px 0 24px 0 !important;
        color: #333 !important;
        font-size: 16px !important;
        font-weight: 500 !important;
      `;

      const buttonContainer = document.createElement("div");
      buttonContainer.style.cssText = `
        display: flex !important;
        gap: 12px !important;
        justify-content: center !important;
      `;

      const confirmButton = document.createElement("button");
      confirmButton.textContent = "Upload";
      confirmButton.style.cssText = `
        background-color: #4CAF50 !important;
        color: white !important;
        border: none !important;
        padding: 12px 24px !important;
        border-radius: 6px !important;
        font-size: 16px !important;
        font-weight: 500 !important;
        cursor: pointer !important;
        transition: background-color 0.2s !important;
      `;

      const cancelButton = document.createElement("button");
      cancelButton.textContent = "Cancel";
      cancelButton.style.cssText = `
        background-color: #f44336 !important;
        color: white !important;
        border: none !important;
        padding: 12px 24px !important;
        border-radius: 6px !important;
        font-size: 16px !important;
        font-weight: 500 !important;
        cursor: pointer !important;
        transition: background-color 0.2s !important;
      `;

      // Add hover effects
      confirmButton.addEventListener("mouseenter", () => {
        confirmButton.style.backgroundColor = "#45a049";
      });
      confirmButton.addEventListener("mouseleave", () => {
        confirmButton.style.backgroundColor = "#4CAF50";
      });

      cancelButton.addEventListener("mouseenter", () => {
        cancelButton.style.backgroundColor = "#d32f2f";
      });
      cancelButton.addEventListener("mouseleave", () => {
        cancelButton.style.backgroundColor = "#f44336";
      });

      // Handle button clicks
      confirmButton.addEventListener("click", () => {
        modal.remove();
        resolve({ confirmed: true });
      });

      cancelButton.addEventListener("click", () => {
        modal.remove();
        resolve({ confirmed: false });
      });

      // Handle ESC key
      const handleKeyDown = (e) => {
        if (e.key === "Escape") {
          modal.remove();
          document.removeEventListener("keydown", handleKeyDown);
          resolve({ confirmed: false });
        }
      };
      document.addEventListener("keydown", handleKeyDown);

      // Assemble modal
      imageContainer.appendChild(image);
      buttonContainer.appendChild(confirmButton);
      buttonContainer.appendChild(cancelButton);

      modalContent.appendChild(title);
      modalContent.appendChild(imageContainer);
      modalContent.appendChild(info);
      modalContent.appendChild(question);
      modalContent.appendChild(buttonContainer);

      modal.appendChild(modalContent);
      document.body.appendChild(modal);

      // Focus the cancel button by default (safer)
      cancelButton.focus();
    });
  }

  // Generic message overlay function
  function showMessageOverlay(message, type, autoHideMs) {
    // Remove any existing message overlays
    const existingMessages = document.querySelectorAll(
      ".screenshot-message-overlay",
    );
    existingMessages.forEach((overlay) => overlay.remove());

    const messageOverlay = document.createElement("div");
    messageOverlay.className = `screenshot-message-overlay screenshot-${type}`;

    let iconHtml = "";
    switch (type) {
      case "success":
        iconHtml = "✓ ";
        break;
      case "error":
        iconHtml = "✗ ";
        break;
      case "loading":
        iconHtml = '<div class="loading-spinner"></div> ';
        break;
    }

    messageOverlay.innerHTML = iconHtml + message;

    // Add styles
    messageOverlay.style.cssText = `
      position: fixed !important;
      top: 20px !important;
      left: 50% !important;
      transform: translateX(-50%) !important;
      z-index: 2147483649 !important;
      padding: 15px 25px !important;
      border-radius: 8px !important;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      font-size: 14px !important;
      font-weight: 500 !important;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3) !important;
      pointer-events: none !important;
      max-width: 400px !important;
      text-align: center !important;
      transition: all 0.3s ease !important;
      opacity: 0 !important;
    `;

    // Type-specific styling
    if (type === "success") {
      messageOverlay.style.backgroundColor = "rgba(76, 175, 80, 0.95)";
      messageOverlay.style.color = "white";
    } else if (type === "error") {
      messageOverlay.style.backgroundColor = "rgba(244, 67, 54, 0.95)";
      messageOverlay.style.color = "white";
    } else if (type === "loading") {
      messageOverlay.style.backgroundColor = "rgba(0, 0, 0, 0.85)";
      messageOverlay.style.color = "white";
    }

    document.body.appendChild(messageOverlay);

    // Animate in
    requestAnimationFrame(() => {
      messageOverlay.style.opacity = "1";
      messageOverlay.style.transform = "translateX(-50%) translateY(10px)";
    });

    // Auto-hide if specified
    if (autoHideMs > 0) {
      setTimeout(() => {
        if (messageOverlay.parentNode) {
          messageOverlay.style.opacity = "0";
          messageOverlay.style.transform = "translateX(-50%) translateY(-10px)";
          setTimeout(() => {
            if (messageOverlay.parentNode) {
              messageOverlay.remove();
            }
          }, 300);
        }
      }, autoHideMs);
    }

    return messageOverlay;
  }
})();
