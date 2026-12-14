# 味见校园 · Hugging Face Spaces / Docker 生产运行配置
# 汤智科 · 24001010902 · 2026-12-14
FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY backend ./backend
COPY frontend ./frontend

# SQLite 数据库与上传图片目录需可写；云端重启后数据会按种子重新初始化
RUN mkdir -p backend/data frontend/images/uploads && chown -R node:node /app
USER node

ENV NODE_ENV=production
ENV PORT=7860
EXPOSE 7860

CMD ["node", "backend/server.js"]
