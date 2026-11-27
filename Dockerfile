FROM node:22-slim

WORKDIR /app

# Install Python + OpenCV for optional server-side face detection
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip libgl1 libglib2.0-0 \
    && pip3 install --no-cache-dir --break-system-packages opencv-python-headless \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3001
EXPOSE 3001

CMD ["npm", "start"]
