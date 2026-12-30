package main

import "net/http"

func register(*http.ServeMux) func() { return func() {} }
