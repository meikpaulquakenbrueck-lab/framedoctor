//go:build !windows

package main

import "errors"

func openBrowser(string) error { return errors.New("Lokale Adresse im Browser öffnen") }
