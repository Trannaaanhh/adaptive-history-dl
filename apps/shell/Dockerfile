FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/shell/package.json apps/shell/package.json
COPY apps/mfe-portal/package.json apps/mfe-portal/package.json
COPY apps/mfe-teacher/package.json apps/mfe-teacher/package.json
COPY apps/mfe-admin/package.json apps/mfe-admin/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
RUN npm ci
COPY apps ./apps
COPY packages ./packages
WORKDIR /app/apps/shell
EXPOSE 3000
CMD ["npm", "run", "dev"]
