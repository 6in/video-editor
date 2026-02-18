#!/bin/bash

# Kill existing Storybook processes
pkill -f "pnpm storybook" 2>/dev/null || true
sleep 1

# Start Storybook in background
cd "$(dirname "$0")/../packages/playground"
pnpm storybook &
