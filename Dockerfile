# The pages
FROM node:26-alpine AS web
WORKDIR /src/web
RUN npm install --global pnpm@12.30.1
COPY web/ ./
RUN pnpm install --frozen-lockfile
RUN pnpm generate

# One program with the pages inside
FROM golang:1.27-alpine AS server
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ cmd/
COPY internal/ internal/
COPY --from=web /src/web/.output/public/ internal/webapi/dist/
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /splits ./cmd/splits

# Only the program, without a shell and without root
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=server /splits /splits
ENV LISTEN_ADDR=0.0.0.0:8080
EXPOSE 8080
ENTRYPOINT ["/splits"]
