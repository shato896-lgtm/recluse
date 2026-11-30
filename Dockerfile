# Cloud Run などで動かすための最小構成。APIキーはイメージに入れず、実行時の環境変数 GEMINI_API_KEY で渡す
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=build /app/dist ./dist
COPY server ./server
# ブランドのデータベース（scripts/brands/build-db.mjs で作成。読み取り専用で使う）
COPY data/brands.sqlite ./data/brands.sqlite
EXPOSE 8080
CMD ["node", "server/server.mjs"]
