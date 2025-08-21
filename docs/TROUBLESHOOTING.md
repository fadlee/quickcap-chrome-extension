# Troubleshooting Guide - Screenshot Capture Extension

This guide helps you diagnose and fix common issues with the Screenshot Capture Chrome Extension.

## Quick Fixes (Try These First)

### 1. Extension Not Loading
- Go to `chrome://extensions/`
- Enable "Developer mode" (top-right toggle)
- Click "Reload" button on the extension
- Check for error messages in red

### 2. Multiple Overlays Appearing
- The extension has been fixed to prevent this
- If it still happens:
  1. Press `ESC` key to cancel selection
  2. Reload the extension in `chrome://extensions/`
  3. Try the capture again

### 3. No Screenshot Being Taken
- Make sure the tab is **active** (click on it first)
- Don't minimize the Chrome window during capture
- Try refreshing the webpage and capturing again

### 4. No Network Activity/Upload
- Check if server URL is configured in Options
- Verify server is running (if using local server)
- Check Chrome DevTools Network tab for error details

## Detailed Troubleshooting

### Extension Issues

#### Problem: "Failed to load extension"
**Symptoms**: Extension won't load in Chrome
**Solutions**:
1. **Check manifest.json syntax**:
   ```bash
   # Validate JSON syntax
   python -m json.tool chrome-extension/manifest.json
   ```

2. **Check file paths**:
   - Ensure all referenced files exist
   - Check spelling in file names
   - Verify folder structure

3. **Icon issues**:
   - Remove icon references temporarily from manifest.json
   - Extension will work with default Chrome icon
   - Use the icon generator tools provided

#### Problem: Extension loads but popup doesn't work
**Symptoms**: Extension icon appears but clicking shows blank popup
**Solutions**:
1. Right-click extension icon → "Inspect popup"
2. Check Console for JavaScript errors
3. Verify popup.html and popup.js exist
4. Check for syntax errors in popup.js

### Screenshot Capture Issues

#### Problem: "Failed to capture screenshot"
**Symptoms**: Error message after selecting area
**Causes & Solutions**:

1. **Tab not active**:
   ```javascript
   // Extension tries to activate tab automatically, but sometimes fails
   // Manual fix: Click on the tab before capturing
   ```

2. **Chrome window minimized**:
   - Keep Chrome window visible during capture
   - Extension cannot capture minimized windows

3. **Tab permissions**:
   - Some special pages block captures (chrome://, file://)
   - Try on a regular webpage (http:// or https://)

4. **Device pixel ratio issues**:
   - High-DPI displays may cause coordinate problems
   - The extension accounts for this, but older Chrome versions may have issues

#### Problem: Selection area incorrect
**Symptoms**: Screenshot captures wrong area
**Solutions**:
1. **Scroll position**:
   - Don't scroll during selection
   - Extension captures viewport, not full page

2. **Zoom level**:
   - Use 100% zoom for most accurate results
   - Extension accounts for pixel ratio but zoom can affect coordinates

3. **Multi-monitor setup**:
   - Ensure Chrome window is on primary monitor
   - Or test on single monitor first

### Content Script Issues

#### Problem: "Content script not responding"
**Symptoms**: No overlay appears when clicking "Start Selection"
**Debug Steps**:

1. **Open Chrome DevTools** on the webpage (F12)
2. **Check Console** for errors
3. **Test content script injection**:
   ```javascript
   // In Console, test if content script is loaded
   window.screenshotExtension
   // Should return object with functions
   ```

4. **Manual cleanup**:
   ```javascript
   // Remove stuck overlays
   document.querySelectorAll('#screenshot-selection-overlay').forEach(el => el.remove());
   ```

#### Problem: Multiple overlays appear
**Symptoms**: Several selection overlays stack on top of each other
**Causes**:
- Content script injected multiple times
- Previous overlays not properly removed

**Solutions**:
1. **Press ESC** to cancel selection
2. **Reload extension**:
   - Go to `chrome://extensions/`
   - Click reload button
3. **Manual cleanup** (see JavaScript above)

### Upload/Server Issues

#### Problem: "Server URL not configured"
**Symptoms**: Error when trying to capture
**Solution**:
1. Click extension icon → Options
2. Enter server URL (e.g., `http://localhost:3000/api/upload`)
3. Click "Save Settings"
4. Test connection with "Test Connection" button

#### Problem: "Network error: Could not reach server"
**Symptoms**: Screenshot captures but upload fails
**Debug Steps**:

1. **Check server is running**:
   ```bash
   # If using example server
   npm start
   # Should show "Server running on port 3000"
   ```

2. **Test server URL manually**:
   ```bash
   curl -X POST http://localhost:3000/api/upload
   ```

3. **Check firewall/network**:
   - Disable firewall temporarily
   - Try different port
   - Test from same machine first

4. **CORS issues**:
   - Server must allow cross-origin requests
   - Example server includes CORS headers
   - For custom servers, add:
     ```javascript
     res.header('Access-Control-Allow-Origin', '*');
     res.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
     res.header('Access-Control-Allow-Headers', 'Content-Type');
     ```

#### Problem: "Upload failed" or server errors
**Symptoms**: Network request reaches server but fails
**Debug Steps**:

1. **Check server logs**:
   ```bash
   # Server should show incoming requests
   # Look for error messages
   ```

2. **File size limits**:
   - Check if image is too large
   - Server may have upload limits
   - Try smaller selection area

3. **Content-Type issues**:
   - Extension sends `multipart/form-data`
   - Server must accept this format
   - Field name is `screenshot`

### Browser Compatibility Issues

#### Problem: Extension doesn't work in Chromium/Edge
**Symptoms**: Various errors or missing functionality
**Solutions**:
- Extension is designed for Chrome Manifest V3
- May work in Chromium-based browsers but not guaranteed
- Test in latest Chrome first

#### Problem: Performance issues
**Symptoms**: Slow capture or browser freezing
**Causes**:
- Large screenshots (high resolution, large selection area)
- Multiple captures in quick succession

**Solutions**:
1. **Reduce selection size**
2. **Wait between captures**
3. **Close other tabs** to free memory
4. **Restart Chrome** if performance degrades

## Debug Tools

### Built-in Debug Page
1. **Open debug page**:
   - Save the debug.html file from the extension
   - Open it in Chrome
   - Run automated tests

2. **Key tests**:
   - Extension status
   - Content script injection
   - Background script communication
   - Screenshot capture
   - Server connection

### Manual Testing

#### Test Content Script:
```javascript
// In webpage console (F12)
chrome.runtime.sendMessage({action: 'ping'}, response => {
    console.log('Extension response:', response);
});
```

#### Test Background Script:
```javascript
// In extension service worker console
// (chrome://extensions/ → "Inspect views: service worker")
chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    console.log('Current tab:', tabs[0]);
});
```

### Chrome DevTools Tips

1. **Extension Service Worker**:
   - `chrome://extensions/` → Extension details → "Inspect views: service worker"
   - Check for errors and console.log messages

2. **Content Script Debugging**:
   - Open DevTools on webpage (F12)
   - Content script errors appear in webpage console

3. **Popup Debugging**:
   - Right-click extension icon → "Inspect popup"
   - Debug popup.js issues

4. **Network Tab**:
   - Monitor upload requests
   - Check request/response details
   - Look for CORS or HTTP errors

## Common Error Messages

### "Invalid selection data"
**Cause**: Selection coordinates missing or invalid
**Fix**: Ensure you drag to create selection area (minimum 10x10 pixels)

### "Failed to capture screenshot. Make sure the tab is active and visible"
**Cause**: Tab not active or Chrome window minimized
**Fix**: Click tab to activate, ensure window visible

### "Server URL not configured"
**Cause**: No server URL set in options
**Fix**: Go to Options → Set server URL → Save

### "CORS error: Server does not allow requests"
**Cause**: Server doesn't have CORS headers
**Fix**: Add CORS headers to server or use example server

### "Extension context invalidated"
**Cause**: Extension was reloaded/updated during operation
**Fix**: Refresh page and try again

## Performance Optimization

### Reduce Memory Usage
1. **Smaller selections** = smaller file sizes
2. **Close unused tabs**
3. **Restart Chrome** periodically

### Improve Capture Speed
1. **Use local server** for testing (faster than remote)
2. **Avoid large selections** on high-DPI displays
3. **Don't scroll or switch tabs** during capture

### Server Optimization
1. **Use SSD storage** for upload directory
2. **Compress images** server-side if needed
3. **Add request logging** to debug issues

## Development Mode

### Enable Debug Logging
The extension includes console.log statements for debugging:

1. **Service Worker Console**:
   ```
   chrome://extensions/ → Extension → "Inspect views: service worker"
   ```

2. **Content Script Console**:
   ```
   F12 on webpage → Console tab
   ```

### Test with Example Server
```bash
# Start example server
cd zaduna-tiktok-order-automation
npm install
npm start

# Server runs on http://localhost:3000
# Upload endpoint: http://localhost:3000/api/upload
```

### Test with Webhook.site
1. Go to https://webhook.site/
2. Copy the unique URL
3. Use as server URL in extension options
4. Captures will appear on webhook.site (without saving files)

## Getting Help

### Information to Collect
When reporting issues, include:

1. **Chrome version**: `chrome://version/`
2. **Extension version**: Check manifest.json
3. **Operating system**
4. **Error messages**: From console or popup
5. **Steps to reproduce**
6. **Server URL** (if not sensitive)

### Debug Log Export
1. Open debug.html
2. Run tests
3. Click "Export Log"
4. Include log file when reporting issues

### Console Errors
1. **Service Worker errors**: 
   ```
   chrome://extensions/ → Extension → "Inspect views: service worker" → Console
   ```

2. **Content Script errors**:
   ```
   F12 on webpage → Console
   ```

3. **Popup errors**:
   ```
   Right-click extension icon → "Inspect popup" → Console
   ```

## Recovery Procedures

### Complete Reset
If extension is completely broken:

1. **Remove extension**:
   ```
   chrome://extensions/ → Remove extension
   ```

2. **Clear storage**:
   ```javascript
   // In any webpage console
   chrome.storage.sync.clear();
   ```

3. **Reload extension**:
   ```
   chrome://extensions/ → "Load unpacked" → Select folder
   ```

4. **Reconfigure settings**:
   - Set server URL in Options
   - Test connection

### Quick Recovery
For temporary issues:

1. **Reload extension**: `chrome://extensions/` → Reload button
2. **Refresh webpage**: F5 or Ctrl+R
3. **Close/reopen popup**: Click extension icon again

### Emergency Cleanup
If overlays are stuck on page:

```javascript
// Run in webpage console (F12)
document.querySelectorAll('[id*="screenshot"]').forEach(el => el.remove());
document.body.style.overflow = '';
```

## Version-Specific Issues

### Chrome 88+ (Manifest V3)
- Extension requires Chrome 88 or later
- Service Workers instead of background pages
- Some APIs changed from V2

### Older Chrome Versions
- Use Manifest V2 version (not provided)
- Different permission model
- Background pages instead of Service Workers

## Security Considerations

### Permissions
Extension requests minimal permissions:
- `activeTab`: Only current tab access
- `scripting`: Inject content scripts
- `storage`: Save server URL
- `tabs`: Screenshot capture

### Server Security
- Use HTTPS in production
- Validate uploaded files
- Implement rate limiting
- Add authentication if needed

### Privacy
- Screenshots processed locally
- Only uploaded to configured server
- No data sent to extension developer

## Final Notes

- Extension works best on regular webpages (http/https)
- Some special pages (chrome://, file://) may not work
- Server must accept multipart/form-data uploads
- Minimum selection size is 10x10 pixels
- Keep Chrome window visible during capture

For additional help, check the debug.html page or examine browser console messages for specific error details.