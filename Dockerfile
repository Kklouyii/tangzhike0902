# 味见校园 · 后端容器镜像
# 用途：部署到 Hugging Face Spaces（Docker SDK）等容器平台
# 姓名：汤智科    学号：24001010902
FROM node:24-slim

# Hugging Face Spaces 以 UID 1000 的非 root 用户运行容器，这里保持一致
RUN useradd -m -u 1000 appuser

WORKDIR /app

# 先复制依赖清单，利用镜像层缓存
COPY package.json package-lock.json ./
RUN npm install --omit=dev && npm cache clean --force

# 前端静态文件与后端服务保持同级目录结构
COPY --chown=appuser:appuser frontend ./frontend
COPY --chown=appuser:appuser backend ./backend

# SQLite 需要在运行时写入数据库文件，提前准备可写目录
RUN mkdir -p /app/backend/data && chown -R appuser:appuser /app

USER appuser
ENV NODE_ENV=production
ENV PORT=7860
EXPOSE 7860

CMD ["node", "backend/server.js"]
