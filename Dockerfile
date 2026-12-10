FROM docker.io/node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Needs DATABASE_URL, AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET at run time.
ENV NODE_ENV=production AUTH_TRUST_HOST=true
EXPOSE 3000

CMD ["npm", "start"]
