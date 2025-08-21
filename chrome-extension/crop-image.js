// crop-image.js - Image cropping utility for screenshot processing
// This script handles image cropping using regular canvas API (not available in service worker)

(function() {
    'use strict';

    // Function to crop image using canvas
    window.cropScreenshotImage = async function(screenshotDataUrl, selection) {
        return new Promise((resolve, reject) => {
            try {
                console.log('Starting image crop with canvas API...');
                console.log('Selection:', selection);

                const img = new Image();

                img.onload = function() {
                    try {
                        console.log('Original image size:', img.width, 'x', img.height);

                        // Create canvas for cropping
                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');

                        // Account for device pixel ratio
                        const pixelRatio = selection.devicePixelRatio || 1;

                        // Calculate crop dimensions
                        const cropX = Math.floor(selection.x * pixelRatio);
                        const cropY = Math.floor(selection.y * pixelRatio);
                        const cropWidth = Math.floor(selection.width * pixelRatio);
                        const cropHeight = Math.floor(selection.height * pixelRatio);

                        console.log('Crop dimensions:', { cropX, cropY, cropWidth, cropHeight, pixelRatio });

                        // Validate crop dimensions
                        if (cropX < 0 || cropY < 0 || cropWidth <= 0 || cropHeight <= 0) {
                            throw new Error('Invalid crop dimensions');
                        }

                        if (cropX + cropWidth > img.width || cropY + cropHeight > img.height) {
                            console.warn('Crop area exceeds image bounds, adjusting...');
                            // Adjust to fit within image bounds
                            const adjustedWidth = Math.min(cropWidth, img.width - cropX);
                            const adjustedHeight = Math.min(cropHeight, img.height - cropY);

                            canvas.width = adjustedWidth;
                            canvas.height = adjustedHeight;

                            ctx.drawImage(
                                img,
                                cropX, cropY, adjustedWidth, adjustedHeight,
                                0, 0, adjustedWidth, adjustedHeight
                            );
                        } else {
                            // Set canvas size to match selection
                            canvas.width = cropWidth;
                            canvas.height = cropHeight;

                            // Draw the cropped portion
                            ctx.drawImage(
                                img,
                                cropX, cropY, cropWidth, cropHeight,  // Source rectangle
                                0, 0, cropWidth, cropHeight           // Destination rectangle
                            );
                        }

                        console.log('Image cropped to:', canvas.width, 'x', canvas.height);

                        // Convert canvas to blob
                        canvas.toBlob((blob) => {
                            if (blob) {
                                console.log('Cropped image blob created, size:', blob.size, 'bytes');
                                resolve(blob);
                            } else {
                                reject(new Error('Failed to create image blob from canvas'));
                            }
                        }, 'image/png', 1.0);

                    } catch (error) {
                        console.error('Error during canvas cropping:', error);
                        reject(new Error('Canvas cropping failed: ' + error.message));
                    }
                };

                img.onerror = function() {
                    reject(new Error('Failed to load screenshot image for cropping'));
                };

                // Load the screenshot data URL
                img.src = screenshotDataUrl;

            } catch (error) {
                console.error('Error setting up image cropping:', error);
                reject(new Error('Image cropping setup failed: ' + error.message));
            }
        });
    };

    // Alternative cropping function using ImageBitmap (if available)
    window.cropScreenshotImageBitmap = async function(screenshotDataUrl, selection) {
        try {
            console.log('Starting image crop with ImageBitmap API...');

            // Convert data URL to blob
            const response = await fetch(screenshotDataUrl);
            const blob = await response.blob();

            // Account for device pixel ratio
            const pixelRatio = selection.devicePixelRatio || 1;

            // Calculate crop dimensions
            const cropX = Math.floor(selection.x * pixelRatio);
            const cropY = Math.floor(selection.y * pixelRatio);
            const cropWidth = Math.floor(selection.width * pixelRatio);
            const cropHeight = Math.floor(selection.height * pixelRatio);

            console.log('Crop dimensions:', { cropX, cropY, cropWidth, cropHeight });

            // Create ImageBitmap with crop options
            const imageBitmap = await createImageBitmap(blob, cropX, cropY, cropWidth, cropHeight);

            // Create canvas and draw cropped image
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            canvas.width = cropWidth;
            canvas.height = cropHeight;

            ctx.drawImage(imageBitmap, 0, 0);

            console.log('Image cropped with ImageBitmap to:', canvas.width, 'x', canvas.height);

            // Convert to blob
            return new Promise((resolve, reject) => {
                canvas.toBlob((blob) => {
                    if (blob) {
                        console.log('ImageBitmap cropped blob created, size:', blob.size, 'bytes');
                        imageBitmap.close(); // Clean up
                        resolve(blob);
                    } else {
                        reject(new Error('Failed to create blob from ImageBitmap canvas'));
                    }
                }, 'image/png', 1.0);
            });

        } catch (error) {
            console.error('ImageBitmap cropping failed:', error);
            throw new Error('ImageBitmap cropping failed: ' + error.message);
        }
    };

    // Utility function to convert blob to data URL
    window.blobToDataUrl = function(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    };

    // Utility function to get image dimensions from data URL
    window.getImageDimensions = function(dataUrl) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                resolve({ width: img.width, height: img.height });
            };
            img.onerror = reject;
            img.src = dataUrl;
        });
    };

    console.log('Image cropping utilities loaded');
})();
