package webapi

import (
	"embed"
	"io/fs"
	"net/http"
	"path"
	"strings"

	"github.com/phanithlim/splits/internal/config"
)

// `mise run build:web` fills this folder with the built Nuxt pages.
//
//go:embed all:dist
var embedded embed.FS

const (
	pagesFolder = "dist"
	appPage     = "dist/200.html"
)

// page serves a built file, or the app itself for any page address.
func (s *server) page(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		writeError(w, http.StatusMethodNotAllowed, "bad_method", "pages can only be read")
		return
	}
	// localhost and 127.0.0.1 do not share cookies, so use only one.
	if config.IsLoopback(s.cfg.AppURL) && r.Host != s.cfg.AppURL.Host {
		http.Redirect(w, r, s.cfg.AppURL.String()+r.URL.RequestURI(), http.StatusFound)
		return
	}

	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "same-origin")

	name := path.Join(pagesFolder, path.Clean("/"+r.URL.Path))
	info, err := fs.Stat(embedded, name)
	if err == nil && !info.IsDir() {
		// Nuxt puts a hash in these names, so they never change.
		if strings.HasPrefix(r.URL.Path, "/_nuxt/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		http.ServeFileFS(w, r, embedded, name)
		return
	}

	html, err := embedded.ReadFile(appPage)
	if err != nil {
		http.Error(w, "The pages are not built yet. Run: mise run build", http.StatusServiceUnavailable)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Write(html)
}
