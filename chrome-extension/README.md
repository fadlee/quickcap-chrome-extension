# Screenshot Capture Chrome Extension

A Chrome Extension (Manifest V3) that allows users to capture selected areas of web pages and automatically upload them to a configurable server.

## Features

- **Area Selection**: Click and drag to select any rectangular area on a webpage
- **Screenshot Capture**: Captures only the selected area with high quality
- **Automatic Upload**: Sends screenshots to your configured server via POST request
- **Configurable Server**: Set your own server URL through the options page
- **Manifest V3**: Built with the latest Chrome extension standards

## Installation

### For Development

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right corner
4. Click "Load unpacked" and select the `chrome-extension` folder
5. The extension should now appear in your extensions list

### File Structure

```
chrome-extension/
├── manifest.json          # Extension configuration
├── popup.html            # Extension popup interface
├── popup.js              # Popup functionality
├── options.html          # Options page interface
├── options.js            # Options page functionality
├── content.js            # Content script for selection UI
├── content.css           # Styles for selection overlay
├── background.js         # Service worker for capture and upload
├── icons/                # Extension icons
│   ├── icon.svg          # Source icon
│   ├── icon16.png        # 16x16 icon
│   ├── icon32.png        # 32x32 icon
│   ├── icon48.png        # 48x48 icon
│   └── icon128.png       # 128x128 icon
└── README.md             # This file
```

## Usage

### 1. Configure Server URL

Before using the extension, you need to set up a server URL:

1. Click the extension icon in Chrome
2. Click "Options" button
3. Enter your server URL (e.g., `https://your-server.com/api/upload`)
4. Click "Save Settings"
5. Optionally test the connection with the "Test Connection" button

### 2. Capture Screenshots

1. Navigate to any webpage
2. Click the extension icon
3. Click "Start Selection"
4. The page will show an overlay - click and drag to select the area you want to capture
5. Release the mouse to complete the selection
6. The screenshot will be automatically captured and uploaded to your server

### 3. Keyboard Shortcuts

- **ESC**: Cancel selection mode
- **Extension Icon**: Opens popup interface

## Server Requirements

Your server must accept POST requests with the following characteristics:

- **Content-Type**: `multipart/form-data`
- **File Field Name**: `screenshot`
- **Additional Fields**:
  - `timestamp`: ISO date string
  - `extension`: Extension name
  - `version`: Extension version

### Example Server Implementation (Node.js/Express)

```javascript
const express = require('express');
const multer = require('multer');
const app = express();

// Configure multer for file uploads
const upload = multer({ 
  dest: 'uploads/',
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

app.post('/api/upload', upload.single('screenshot'), (req, res) => {
  console.log('Screenshot received:', {
    filename: req.file.filename,
    originalname: req.file.originalname,
    size: req.file.size,
    timestamp: req.body.timestamp
  });

  res.json({ 
    success: true, 
    message: 'Screenshot uploaded successfully',
    filename: req.file.filename
  });
});

app.listen(3000, () => {
  console.log('Server running on port 3000');
});
```

### Example Python/Flask Server

```python
from flask import Flask, request, jsonify
import os
from werkzeug.utils import secure_filename

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 10 * 1024 * 1024  # 10MB

@app.route('/api/upload', methods=['POST'])
def upload_screenshot():
    if 'screenshot' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['screenshot']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    if file:
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        return jsonify({
            'success': True,
            'message': 'Screenshot uploaded successfully',
            'filename': filename,
            'timestamp': request.form.get('timestamp')
        })

if __name__ == '__main__':
    os.makedirs('uploads', exist_ok=True)
    app.run(debug=True, port=3000)
```

## Testing

### Quick Test with webhook.site

For quick testing without setting up a server:

1. Go to [webhook.site](https://webhook.site/)
2. Copy the unique URL provided
3. Use this URL in the extension options
4. Capture a screenshot - you'll see the request details on webhook.site

## Technical Details

### Permissions

The extension requires these permissions:

- `activeTab`: Access to the current tab for screenshots
- `scripting`: Inject content scripts for selection UI
- `storage`: Save server URL configuration
- `tabs`: Manage tab interactions

### Architecture

1. **Popup (`popup.js`)**: Main interface, triggers selection mode
2. **Content Script (`content.js`)**: Handles selection overlay and user interaction
3. **Background Script (`background.js`)**: Processes screenshots and uploads
4. **Options Page (`options.js`)**: Manages server configuration

### Screenshot Process

1. User selects area on webpage through content script
2. Content script sends selection coordinates to background script
3. Background script captures full tab screenshot using `chrome.tabs.captureVisibleTab`
4. Image is cropped to match selection area using HTML5 Canvas
5. Cropped image is uploaded to configured server via FormData

## Troubleshooting

### Common Issues

**"Server URL not configured"**
- Solution: Go to Options and set a valid server URL

**"Failed to capture screenshot"**
- Solution: Make sure the tab is active and visible when capturing

**"Network error: Could not reach server"**
- Solution: Check your internet connection and verify the server URL is correct

**"CORS error"**
- Solution: Your server needs to allow requests from Chrome extensions

**Selection too small**
- Solution: Draw a larger selection rectangle (minimum 10x10 pixels)

### Debug Mode

Enable Chrome's Developer Tools for the extension:

1. Go to `chrome://extensions/`
2. Find the extension and click "Details"
3. Click "Inspect views: background page" to debug the service worker
4. Use `chrome://extensions/` errors section for content script issues

## Development

### Building Icons

If you need to regenerate icons from the SVG:

```bash
# Install imagemagick (macOS)
brew install imagemagick

# Convert SVG to different sizes
convert icons/icon.svg -resize 16x16 icons/icon16.png
convert icons/icon.svg -resize 32x32 icons/icon32.png
convert icons/icon.svg -resize 48x48 icons/icon48.png
convert icons/icon.svg -resize 128x128 icons/icon128.png
```

### Code Structure

- **Manifest V3**: Uses service workers instead of background pages
- **Modern JavaScript**: ES6+ features with async/await
- **Error Handling**: Comprehensive error catching and user feedback
- **Responsive Design**: Works on different screen sizes
- **Accessibility**: High contrast and reduced motion support

## License

MIT License - feel free to use and modify as needed.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Version History

- **1.0.0**: Initial release with area selection and server upload functionality