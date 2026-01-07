#!/bin/bash

# Build the application
echo "Starting build process..."
bun tauri build

# Check if build was successful
if [ $? -eq 0 ]; then
    echo "Build successful!"
    
    # Find the .dmg file
    # Tauri v2 might put it in slightly different places, usually target/release/bundle/dmg/ or target/release/bundle/macos/
    # We will look for it in src-tauri/target/release/bundle/dmg/ first
    
    DMG_FILE=$(find src-tauri/target/release/bundle -name "*.dmg" | head -n 1)
    
    if [ -n "$DMG_FILE" ]; then
        echo "Found .dmg file: $DMG_FILE"
        FILENAME=$(basename "$DMG_FILE")
        DESTINATION="$HOME/Desktop/$FILENAME"
        
        # Move the file
        cp "$DMG_FILE" "$DESTINATION"
        
        echo "Successfully copied $FILENAME to Desktop!"
    else
        echo "Error: Could not find .dmg file in src-tauri/target/release/bundle"
        exit 1
    fi
else
    echo "Build failed!"
    exit 1
fi
