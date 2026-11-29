# Stage 1: Build
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

COPY . .

# توليد Prisma Client وبناء مشروع NestJS
RUN npx prisma generate
RUN npm run build

# Stage 2: Production
FROM node:20-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
COPY prisma ./prisma/

# تثبيت مكتبات التشغيل فقط (من غير devDependencies)
RUN npm ci --omit=dev
RUN npx prisma generate

# نسخ الكود المبني من المرحلة الأولى
COPY --from=builder /app/dist ./dist

# لو بترفعي صور محلية في مجلد uploads
RUN mkdir -p uploads

EXPOSE 3000

# تشغيل المايجريشن تلقائياً ثم تشغيل السيرفر
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main.js"]