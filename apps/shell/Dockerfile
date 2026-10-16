FROM node:22-alpine AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps/shell/package.json ./apps/shell/package.json
COPY apps/mfe-portal/package.json ./apps/mfe-portal/package.json
COPY apps/mfe-teacher/package.json ./apps/mfe-teacher/package.json
COPY apps/mfe-admin/package.json ./apps/mfe-admin/package.json
COPY packages/shared-types/package.json ./packages/shared-types/package.json
RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline --fetch-retries=5 --fetch-retry-mintimeout=1000 --fetch-retry-maxtimeout=30000
COPY apps/ ./apps/
COPY packages/ ./packages/
COPY scripts/frontend.mjs ./scripts/frontend.mjs
ARG APP=shell
ARG VITE_CORE_API_URL=http://localhost:8000
ARG VITE_AI_ENGINE_URL=http://localhost:8001
ARG VITE_PORTAL_URL=http://localhost:3001/assets/remoteEntry.js
ARG VITE_TEACHER_URL=http://localhost:3002/assets/remoteEntry.js
ARG VITE_ADMIN_URL=http://localhost:3003/assets/remoteEntry.js
RUN npm run build --workspace=@adaptive-history/${APP}
FROM nginx:1.27-alpine
ARG APP=shell
COPY --from=build /workspace/apps/${APP}/dist /usr/share/nginx/html
COPY apps/shell/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
