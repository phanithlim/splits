package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"github.com/phanithlim/splits/internal/config"
	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/github"
	"github.com/phanithlim/splits/internal/service"
	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/webapi"
)

const (
	sampleFolder    = ".local/coros-sample"
	shutdownTimeout = 10 * time.Second
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "splits:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, args []string) error {
	cfg, err := config.Load(os.Getenv)
	if err != nil {
		return err
	}
	st, err := store.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer st.Close()
	client, err := coros.New(coros.Config{
		ServerURL:   cfg.CorosURL,
		CallbackURL: cfg.AppURL.String() + webapi.CallbackPath,
		TokenKey:    cfg.TokenKey,
	}, st)
	if err != nil {
		return err
	}

	if len(args) == 0 {
		var gh *github.Client
		if cfg.GitHubUser != "" {
			gh = github.New(cfg.GitHubUser)
		}
		svc := service.New(st, client, gh, cfg.TimeZone)
		return serve(ctx, cfg, svc, webapi.New(cfg, st, client, svc))
	}
	if len(args) == 1 && args[0] == "sample" {
		if err := client.Sample(ctx, sampleFolder); err != nil {
			return err
		}
		fmt.Println("Saved raw COROS replies in", sampleFolder)
		return nil
	}
	return fmt.Errorf("unknown command: use no command to run the server, or sample")
}

func serve(ctx context.Context, cfg config.Config, svc *service.Service, handler http.Handler) error {
	srv := &http.Server{
		Addr:              cfg.ListenAddr,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}
	// Wait for a running sync, because main closes the database next.
	var background sync.WaitGroup
	syncCtx, stopSync := context.WithCancel(ctx)
	background.Go(func() {
		if cfg.SyncKey == "" {
			svc.Run(syncCtx)
		} else {
			svc.RunWhenAsked(syncCtx)
		}
	})
	defer background.Wait()
	defer stopSync()

	failed := make(chan error, 1)
	go func() {
		failed <- srv.ListenAndServe()
	}()
	slog.Info("Splits is running", "address", cfg.AppURL.String())

	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	stopCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), shutdownTimeout)
	defer cancel()
	err := srv.Shutdown(stopCtx)
	if errors.Is(err, context.DeadlineExceeded) {
		return srv.Close()
	}
	return err
}
