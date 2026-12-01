.PHONY: up down api web tidy test

up:
	docker compose up -d postgres

down:
	docker compose down

api:
	cd backend && go run ./cmd/api

web:
	cd frontend && pnpm dev

tidy:
	cd backend && go mod tidy
	cd frontend && pnpm install

test:
	cd backend && go test ./...
