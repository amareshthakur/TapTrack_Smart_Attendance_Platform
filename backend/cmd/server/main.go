// cmd/server/main.go
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	api "github.com/attendence_backend/internal/api/routes"
	"github.com/attendence_backend/internal/config"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/attendence_backend/internal/util"
	"github.com/jackc/pgx/v5/pgxpool"
)

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// Signals that will trigger graceful shutdown
var interruptSignals = []os.Signal{
	os.Interrupt,
	syscall.SIGTERM,
	syscall.SIGINT,
}

func main() {
	// 0️⃣ Initialize Logger
	util.InitLogger()
	defer util.Logger.Sync()

	// 1️⃣ Load configuration using Viper
	cfg, err := config.LoadConfig(".")
	if err != nil {
		log.Fatal("cannot load config:", err)
	}

	// 2️⃣ Connect to PostgreSQL using pgxpool
	// Read DATABASE_URL directly from env as primary source (Viper can miss it on some platforms)
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = cfg.DatabaseURL
	}
	// Strip accidental "KEY=value" format (Railway RAW editor bug)
	if idx := strings.Index(dbURL, "postgresql://"); idx > 0 {
		dbURL = dbURL[idx:]
	}
	log.Println("connecting to database host:", dbURL[:min(40, len(dbURL))])
	ctx := context.Background()
	connPool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatal("cannot connect to database:", err)
	}
	defer connPool.Close()

	// Test database connection
	if err := connPool.Ping(ctx); err != nil {
		log.Fatal("cannot ping database:", err)
	}
	log.Println("connected to database")

	// 3️⃣ Create store and server
	store := sqlc.NewStore(connPool)
	server, err := api.NewServer(cfg, store)
	if err != nil {
		log.Fatal("cannot create server:", err)
	}

	// 4️⃣ Create HTTP server with security configurations
	httpServer := &http.Server{
		Addr:    cfg.HTTPServerAddress,
		Handler: server.GetRouter(),
		// Prevent slow clients from holding connections
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
		// Limit request header size
		MaxHeaderBytes: 1 << 20, // 1MB
	}

	// 5️⃣ Channel to listen for OS signals
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, interruptSignals...)

	// 6️⃣ Start server in a goroutine
	go func() {
		log.Println("HTTP server started on", cfg.HTTPServerAddress)

		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal("server error:", err)
		}
	}()

	// 7️⃣ Wait for shutdown signal
	<-quit
	log.Println("shutdown signal received")

	// 8️⃣ Create context with timeout for graceful shutdown
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// 9️⃣ Shutdown HTTP server gracefully
	if err := httpServer.Shutdown(shutdownCtx); err != nil {
		log.Println("server forced to shutdown:", err)
	} else {
		log.Println("server shutdown completed gracefully")
	}

	log.Println("application exited cleanly")
}
