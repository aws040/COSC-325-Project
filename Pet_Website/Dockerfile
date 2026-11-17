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

#build command for docker
#docker build -t dual-showcase .

#Start command for docker
#docker run -d --restart unless-stopped --name active-showcase --env-file .env -p 80:5173 dual-showcase