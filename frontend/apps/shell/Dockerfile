FROM node:22-alpine AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY frontend/apps/ ./frontend/apps/
COPY frontend/packages/ ./frontend/packages/
COPY scripts/frontend.mjs ./scripts/frontend.mjs
RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline --fetch-retries=1 --fetch-timeout=30000
ARG APP=shell
ARG VITE_CORE_API_URL=http://localhost:8000
ARG VITE_AI_ENGINE_URL=http://localhost:8001
ARG VITE_PORTAL_URL=http://localhost:3001/assets/remoteEntry.js
ARG VITE_TEACHER_URL=http://localhost:3002/assets/remoteEntry.js
ARG VITE_ADMIN_URL=http://localhost:3003/assets/remoteEntry.js
RUN npm run build --workspace=@adaptive-history/${APP}
FROM nginx:1.27-alpine
ARG APP=shell
COPY --from=build /workspace/frontend/apps/${APP}/dist /usr/share/nginx/html
COPY frontend/apps/shell/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
