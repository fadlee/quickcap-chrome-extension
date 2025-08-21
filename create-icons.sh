#!/bin/bash

# create-icons.sh - Convert SVG icon to PNG files for Chrome extension

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}Chrome Extension Icon Generator${NC}"
echo "=================================="

# Check if ImageMagick is installed
if ! command -v convert &> /dev/null; then
    echo -e "${RED}Error: ImageMagick is not installed.${NC}"
    echo ""
    echo "To install ImageMagick:"
    echo "  macOS: brew install imagemagick"
    echo "  Ubuntu/Debian: sudo apt-get install imagemagick"
    echo "  Windows: Download from https://imagemagick.org/script/download.php#windows"
    echo ""
    echo "Alternative: Use the create-icons.html file to generate icons in your browser"
    exit 1
fi

# Set paths
SVG_FILE="chrome-extension/icons/icon.svg"
ICONS_DIR="chrome-extension/icons"

# Check if SVG file exists
if [ ! -f "$SVG_FILE" ]; then
    echo -e "${RED}Error: SVG file not found at $SVG_FILE${NC}"
    exit 1
fi

echo -e "${YELLOW}Converting SVG to PNG icons...${NC}"

# Create icons directory if it doesn't exist
mkdir -p "$ICONS_DIR"

# Define icon sizes
sizes=(16 32 48 128)

# Convert SVG to PNG for each size
for size in "${sizes[@]}"; do
    output_file="$ICONS_DIR/icon${size}.png"

    echo "Creating ${size}x${size} icon..."

    if convert "$SVG_FILE" -resize "${size}x${size}" -background none "$output_file"; then
        echo -e "  ${GREEN}✓${NC} Created $output_file"
    else
        echo -e "  ${RED}✗${NC} Failed to create $output_file"
    fi
done

echo ""
echo -e "${GREEN}Icon generation complete!${NC}"
echo ""
echo "Generated files:"
for size in "${sizes[@]}"; do
    output_file="$ICONS_DIR/icon${size}.png"
    if [ -f "$output_file" ]; then
        file_size=$(ls -lah "$output_file" | awk '{print $5}')
        echo "  - icon${size}.png (${file_size})"
    fi
done

echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Update your manifest.json to include icon references"
echo "2. Add this to your manifest.json:"
echo ""
echo '  "action": {'
echo '    "default_popup": "popup.html",'
echo '    "default_title": "Screenshot Capture",'
echo '    "default_icon": {'
echo '      "16": "icons/icon16.png",'
echo '      "32": "icons/icon32.png",'
echo '      "48": "icons/icon48.png",'
echo '      "128": "icons/icon128.png"'
echo '    }'
echo '  },'
echo ''
echo '  "icons": {'
echo '    "16": "icons/icon16.png",'
echo '    "32": "icons/icon32.png",'
echo '    "48": "icons/icon48.png",'
echo '    "128": "icons/icon128.png"'
echo '  },'

echo ""
echo -e "${GREEN}Your Chrome extension should now load without icon errors!${NC}"
