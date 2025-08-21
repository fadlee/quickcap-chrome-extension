// options.js - Handles options page functionality for configuring server URL

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('optionsForm');
    const serverUrlInput = document.getElementById('serverUrl');
    const testBtn = document.getElementById('testBtn');
    const clearBtn = document.getElementById('clearBtn');
    const statusDiv = document.getElementById('status');

    // Initialize options page
    init();

    async function init() {
        // Load saved settings
        try {
            const result = await chrome.storage.sync.get(['serverUrl', 'enableConfirmation']);
            if (result.serverUrl) {
                serverUrlInput.value = result.serverUrl;
            }
            // Set confirmation checkbox (default to true if not set)
            const enableConfirmation = document.getElementById('enableConfirmation');
            enableConfirmation.checked = result.enableConfirmation !== false;
        } catch (error) {
            console.error('Error loading settings:', error);
            showStatus('Error loading settings', 'error');
        }
    }

    // Handle form submission
    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        const serverUrl = serverUrlInput.value.trim();

        if (!serverUrl) {
            showStatus('Please enter a server URL', 'error');
            return;
        }

        // Validate URL format
        try {
            new URL(serverUrl);
        } catch (error) {
            showStatus('Please enter a valid URL', 'error');
            return;
        }

        try {
            // Get confirmation setting
            const enableConfirmation = document.getElementById('enableConfirmation').checked;

            // Save to storage
            await chrome.storage.sync.set({
                serverUrl: serverUrl,
                enableConfirmation: enableConfirmation
            });

            showStatus('Settings saved successfully!', 'success');

            // Notify popup about the change
            chrome.runtime.sendMessage({
                action: 'settingsUpdated',
                serverUrl: serverUrl,
                enableConfirmation: enableConfirmation
            });

        } catch (error) {
            console.error('Error saving settings:', error);
            showStatus('Error saving settings', 'error');
        }
    });

    // Handle test connection button
    testBtn.addEventListener('click', async function() {
        const serverUrl = serverUrlInput.value.trim();

        if (!serverUrl) {
            showStatus('Please enter a server URL first', 'error');
            return;
        }

        // Validate URL format
        try {
            new URL(serverUrl);
        } catch (error) {
            showStatus('Please enter a valid URL', 'error');
            return;
        }

        testBtn.disabled = true;
        showStatus('Testing connection...', 'info');

        try {
            // Create a simple test request
            const response = await fetch(serverUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    test: true,
                    message: 'Connection test from Screenshot Capture Extension'
                })
            });

            if (response.ok) {
                showStatus(`Connection test successful! Server responded with status ${response.status}`, 'success');
            } else {
                showStatus(`Server responded with status ${response.status}: ${response.statusText}`, 'error');
            }
        } catch (error) {
            console.error('Connection test failed:', error);

            // Provide more specific error messages
            if (error.name === 'TypeError' && error.message.includes('fetch')) {
                showStatus('Connection failed: Unable to reach server. Check URL and network connection.', 'error');
            } else if (error.message.includes('CORS')) {
                showStatus('CORS error: Server may not allow requests from extensions. This might still work for actual uploads.', 'info');
            } else {
                showStatus(`Connection test failed: ${error.message}`, 'error');
            }
        } finally {
            testBtn.disabled = false;
        }
    });

    // Handle clear settings button
    clearBtn.addEventListener('click', async function() {
        if (confirm('Are you sure you want to clear all settings?')) {
            try {
                await chrome.storage.sync.remove(['serverUrl', 'enableConfirmation']);
                serverUrlInput.value = '';
                document.getElementById('enableConfirmation').checked = true; // Reset to default
                showStatus('Settings cleared successfully', 'success');

                // Notify popup about the change
                chrome.runtime.sendMessage({
                    action: 'settingsCleared'
                });

            } catch (error) {
                console.error('Error clearing settings:', error);
                showStatus('Error clearing settings', 'error');
            }
        }
    });

    // Utility function to show status messages
    function showStatus(message, type) {
        statusDiv.textContent = message;
        statusDiv.className = `status ${type}`;
        statusDiv.style.display = 'block';

        // Auto-hide messages after 5 seconds
        setTimeout(() => {
            statusDiv.style.display = 'none';
        }, 5000);
    }

    // Handle real-time URL validation
    serverUrlInput.addEventListener('input', function() {
        const url = this.value.trim();

        if (url && url.length > 0) {
            try {
                new URL(url);
                this.style.borderColor = '#4CAF50';
            } catch (error) {
                this.style.borderColor = '#f44336';
            }
        } else {
            this.style.borderColor = '#ddd';
        }
    });

    // Listen for messages from other parts of the extension
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.action === 'openOptions') {
            // Focus on the server URL input when options is opened from popup
            serverUrlInput.focus();
        }
    });
});

// Handle any unhandled promise rejections
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection in options:', event.reason);
});
