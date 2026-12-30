package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestLocalRequest(t *testing.T) {
	addr := "127.0.0.1:35700"
	r := httptest.NewRequest("POST", "http://"+addr+"/secret/api/start", nil)
	if allowed(r, addr, "/secret/") {
		t.Fatal("missing headers")
	}
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("Origin", "http://"+addr)
	r.Header.Set("X-Local-Client", "1")
	if !allowed(r, addr, "/secret/") || allowed(r, addr, "/different/") || allowed(r, "localhost", "/secret/") {
		t.Fatal("request boundary")
	}
	r.Header.Set("Origin", "https://example.org")
	if allowed(r, addr, "/secret/") {
		t.Fatal("foreign origin")
	}
}
func TestBoundedJSON(t *testing.T) {
	m := http.NewServeMux()
	handle(m, "t", func(_ context.Context, b json.RawMessage) (any, error) { return true, nil })
	for s, want := range map[string]int{"{}": 200, "{": 400, strings.Repeat("x", 9000): 400} {
		w := httptest.NewRecorder()
		m.ServeHTTP(w, httptest.NewRequest("POST", "http://localhost/api/t", strings.NewReader(s)))
		if w.Code != want {
			t.Fatal(w.Code)
		}
	}
}
