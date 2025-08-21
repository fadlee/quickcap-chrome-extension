# Installation and Setup Guide

This guide will walk you through installing and setting up the Screenshot Capture Chrome Extension with the example server.

## Prerequisites

- Google Chrome browser
- Node.js (version 14 or higher)
- npm (comes with Node.js)
- Basic command line knowledge

## Quick Start

### Step 1: Install the Chrome Extension

1. **Download/Clone the Project**
   ```bash
   git clone <repository-url>
   cd zaduna-tiktok-order-automation
   ```

2. **Load Extension in Chrome**
   - Open Google Chrome
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right corner)
   - Click "Load unpacked"
   - Select the `chrome-extension` folder from this project
   - The extension icon should appear in your Chrome toolbar

### Step 2: Set Up the Server (Optional but Recommended)

1. **Install Server Dependencies**
   ```bash
   npm install
   ```

2. **Start the Server**
   ```bash
   npm start
   ```
   
   The server will start on `http://localhost:3000`

3. **Verify Server is Running**
   - Open `http://localhost:3000` in your browser
   - You should see a JSON response with server information

### Step 3: Configure the Extension

1. **Open Extension Options**
   - Click the extension icon in Chrome
   - Click "Options" button

2. **Set Server URL**
   - Enter: `http://localhost:3000/api/upload`
   - Click "Save Settings"
   - Click "Test Connection" to verify (optional)

### Step 4: Test the Extension

1. **Navigate to Any Website**
   - Go to any webpage (e.g., `https://example.com`)

2. **Capture a Screenshot**
   - Click the extension icon
   - Click "Start Selection"
   - Click and drag to select an area on the page
   - Release to capture

3. **Check Results**
   - Screenshots are saved in the `uploads/` folder
   - Check server console for upload logs

## Advanced Configuration

### Using Your Own Server

If you want to use your own server instead of the example one:

1. **Server Requirements**
   - Must accept POST requests to your chosen endpoint
   - Must support `multipart/form-data` uploads
   - Must accept a file field named `screenshot`

2. **Example Server Endpoints**
   ```
   POST /your-endpoint
   Content-Type: multipart/form-data
   
   Fields:
   - screenshot: PNG image file
   - timestamp: ISO date string
   - extension: "screenshot-capture-extension"
   - version: "1.0"
   ```

### Server Implementation Examples

#### Node.js/Express
```javascript
const express = require('express');
const multer = require('multer');
const upload = multer({ dest: 'uploads/' });

app.post('/api/upload', upload.single('screenshot'), (req, res) => {
  console.log('Screenshot received:', req.file.filename);
  res.json({ success: true, filename: req.file.filename });
});
```

#### Python/Flask
```python
from flask import Flask, request, jsonify
from werkzeug.utils import secure_filename

@app.route('/api/upload', methods=['POST'])
def upload_screenshot():
    file = request.files['screenshot']
    filename = secure_filename(file.filename)
    file.save(f'uploads/{filename}')
    return jsonify({'success': True, 'filename': filename})
```

#### PHP
```php
<?php
if ($_FILES['screenshot']['error'] === UPLOAD_ERR_OK) {
    $filename = 'screenshot_' . time() . '.png';
    move_uploaded_file($_FILES['screenshot']['tmp_name'], 'uploads/' . $filename);
    echo json_encode(['success' => true, 'filename' => $filename]);
}
?>
```

### Testing with webhook.site

For quick testing without setting up a server:

1. Go to [webhook.site](https://webhook.site/)
2. Copy the unique URL provided (e.g., `https://webhook.site/12345678-1234-1234-1234-123456789abc`)
3. Use this URL in extension options
4. Capture screenshots and view requests on webhook.site

## Troubleshooting

### Extension Not Loading

**Problem**: Extension doesn't appear after loading
**Solution**: 
- Check for errors in `chrome://extensions/`
- Make sure you selected the `chrome-extension` folder, not the parent folder
- Refresh the extensions page

### Server Connection Issues

**Problem**: "Network error: Could not reach server"
**Solutions**:
- Ensure server is running (`npm start`)
- Check server URL is correct (include `/api/upload`)
- Verify firewall/network settings
- Try `http://localhost:3000/api/upload` for local testing

### CORS Issues

**Problem**: "CORS error" in extension
**Solution**: 
- The example server includes CORS headers
- For custom servers, add CORS headers:
  ```javascript
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  ```

### Capture Issues

**Problem**: "Failed to capture screenshot"
**Solutions**:
- Make sure the tab is active and visible
- Don't minimize Chrome window during capture
- Try refreshing the webpage and trying again

**Problem**: "Selection too small"
**Solution**: Draw a larger rectangle (minimum 10x10 pixels)

### Upload Issues

**Problem**: Screenshots not uploading
**Solutions**:
- Check server logs for errors
- Verify server URL is correct
- Test server endpoint manually
- Check network connectivity

## File Structure

```
zaduna-tiktok-order-automation/
├── chrome-extension/          # Chrome extension files
│   ├── manifest.json         # Extension configuration
│   ├── popup.html/js         # Extension popup
│   ├── options.html/js       # Options page
│   ├── content.js/css        # Content script
│   ├── background.js         # Service worker
│   ├── icons/                # Extension icons
│   └── README.md            # Extension documentation
├── example-server.js         # Example Node.js server
├── package.json             # Server dependencies
├── uploads/                 # Screenshot storage (created automatically)
└── INSTALLATION.md          # This file
```

## Development Mode

### Debugging the Extension

1. **Service Worker Debugging**
   ```
   chrome://extensions/ → Extension Details → "Inspect views: service worker"
   ```

2. **Content Script Debugging**
   - Open Developer Tools on any webpage (F12)
   - Check Console for content script logs

3. **Popup Debugging**
   - Right-click extension icon → "Inspect popup"

### Making Changes

1. **Extension Code Changes**
   - Edit files in `chrome-extension/` folder
   - Go to `chrome://extensions/`
   - Click refresh icon for your extension
   - Test changes

2. **Server Code Changes**
   - Edit `example-server.js`
   - Restart server (`Ctrl+C` then `npm start`)
   - Or use `npm run dev` for auto-restart

## Production Deployment

### Extension Distribution

1. **Chrome Web Store**
   - Create developer account
   - Package extension as ZIP
   - Submit for review
   - Follow Chrome Web Store policies

2. **Enterprise Distribution**
   - Use Chrome Enterprise policies
   - Deploy via Active Directory
   - Configure server URLs centrally

### Server Deployment

1. **Environment Variables**
   ```bash
   export PORT=8080
   export UPLOAD_DIR=/path/to/uploads
   ```

2. **Security Considerations**
   - Enable HTTPS in production
   - Implement authentication if needed
   - Limit file sizes and types
   - Set up proper CORS policies
   - Use environment variables for sensitive data

3. **Hosting Options**
   - AWS EC2/Lambda
   - Google Cloud Platform
   - Heroku
   - Digital Ocean
   - Vercel (for serverless)

## Support

### Common Commands

```bash
# Install dependencies
npm install

# Start server
npm start

# Start server with auto-restart
npm run dev

# Check server status
curl http://localhost:3000/health

# Test upload endpoint
curl -F "screenshot=@test-image.png" http://localhost:3000/api/upload
```

### Useful URLs

- Extension management: `chrome://extensions/`
- Extension errors: Check extension details page
- Server health: `http://localhost:3000/health`
- Server screenshots: `http://localhost:3000/api/screenshots`

### Getting Help

1. Check the browser console for JavaScript errors
2. Check server logs for upload errors
3. Verify all URLs and configurations
4. Test with a simple image upload tool first
5. Use webhook.site for debugging uploads

## License

This project is licensed under the MIT License - see the LICENSE file for details.