package main

import (
	"context"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed web/*
var assets embed.FS

type apiFn func(context.Context, json.RawMessage) (any, error)

func handle(m *http.ServeMux, route string, fn apiFn) {
	m.HandleFunc("POST /api/"+route, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 8192))
		if err != nil || !json.Valid(data) {
			http.Error(w, "Ungültige Eingabe", 400)
			return
		}
		v, err := fn(r.Context(), data)
		if err != nil {
			w.WriteHeader(400)
			_ = json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(v)
	})
}

func allowed(r *http.Request, addr, root string) bool {
	if r.Host != addr || !strings.HasPrefix(r.URL.Path, root) {
		return false
	}
	origin := r.Header.Get("Origin")
	if origin != "" && origin != "http://"+addr {
		return false
	}
	if r.Method == http.MethodPost {
		return r.Header.Get("Content-Type") == "application/json" && r.Header.Get("X-Local-Client") == "1" && origin == "http://"+addr
	}
	return r.Method == "GET" || r.Method == "HEAD"
}

func main() {
	quiet := flag.Bool("no-browser", false, "Nur die lokale Adresse ausgeben")
	flag.Parse()
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		log.Fatal(err)
	}
	defer listener.Close()
	b := make([]byte, 24)
	if _, err = rand.Read(b); err != nil {
		log.Fatal(err)
	}
	root := "/" + hex.EncodeToString(b) + "/"
	addr := listener.Addr().String()
	url := "http://" + addr + root
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancel()
	var heartbeat atomic.Int64
	heartbeat.Store(time.Now().Unix())
	mux := http.NewServeMux()
	cleanup := register(mux)
	defer cleanup()
	handle(mux, "alive", func(context.Context, json.RawMessage) (any, error) { return true, nil })
	handle(mux, "quit", func(context.Context, json.RawMessage) (any, error) { cancel(); return true, nil })
	dir, err := fs.Sub(assets, "web")
	if err != nil {
		log.Fatal(err)
	}
	mux.Handle("GET /", http.FileServer(http.FS(dir)))
	gateway := http.StripPrefix(strings.TrimSuffix(root, "/"), mux)
	server := &http.Server{ReadHeaderTimeout: 4 * time.Second, ReadTimeout: 10 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16384, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !allowed(r, addr, root) {
			http.NotFound(w, r)
			return
		}
		heartbeat.Store(time.Now().Unix())
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; media-src 'self' blob:; img-src 'self' data: blob:; connect-src 'self'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")
		gateway.ServeHTTP(w, r)
	})}
	go func() {
		if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
			log.Print(err)
			cancel()
		}
	}()
	fmt.Println(url)
	if !*quiet {
		if err := openBrowser(url); err != nil {
			log.Print(err)
		}
	}
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	for ctx.Err() == nil {
		select {
		case <-ctx.Done():
		case t := <-ticker.C:
			if t.Unix()-heartbeat.Load() > 240 {
				cancel()
			}
		}
	}
	timeout, stop := context.WithTimeout(context.Background(), 5*time.Second)
	defer stop()
	if err := server.Shutdown(timeout); err != nil {
		_ = server.Close()
	}
}
