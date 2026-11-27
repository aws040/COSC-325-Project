FROM python:3.12-slim

# Install Node.js and npm
RUN apt-get update && apt-get install -y nodejs npm

# Set working directory
WORKDIR /app

# Copy dependency definition files from the root
COPY requirements.txt package*.json ./

# Install Python and Node dependencies
RUN pip install --no-cache-dir -r requirements.txt
RUN npm install

# Copy the rest of the project files into the container
COPY . .

# Ensure the startup script is executable
RUN chmod +x start.sh

#Build the website for faster startup
RUN npm run build

# Expose ports for Uvicorn and Vite
EXPOSE 8000
EXPOSE 5173

# Run the startup script
CMD ["./start.sh"]

# Build command for docker
# docker build -t dual-showcase .

# Start command for docker (with persistent media storage)
# The -v flag mounts the host's media/ folder so pet photos survive container rebuilds.
# On Linux/macOS, use an absolute path like $(pwd)/media:/app/media
# On Windows PowerShell, use: docker run -d --restart unless-stopped --name active-showcase --env-file .env -p 80:5173 -p 127.0.0.1:8000:8000 -v ${PWD}/media:/app/media dual-showcase
# On Windows CMD, use: docker run -d --restart unless-stopped --name active-showcase --env-file .env -p 80:5173 -p 127.0.0.1:8000:8000 -v %CD%/media:/app/media dual-showcase
# Your MySQL database runs on your external web server — no database volume mount is needed.