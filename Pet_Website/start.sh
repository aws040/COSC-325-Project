#!/bin/bash

# Start Uvicorn backend in the background
python3 -m uvicorn Main:app --host 0.0.0.0 --port 8000 &

# Start Vite frontend dev server in the background
#npm run dev -- --host 0.0.0.0 --port 5173 &

#Creates a proper preview that consumes less CPU and RAM while also being faster
npx vite preview --host 0.0.0.0 --port 5173

# Keep the container running
wait