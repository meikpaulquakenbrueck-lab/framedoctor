package main

import (
	"fmt"
	"runtime"
	"syscall"
	"unsafe"
)

func openBrowser(url string) error {
	dll := syscall.NewLazyDLL("shell32.dll")
	target, err := syscall.UTF16PtrFromString(url)
	if err != nil {
		return err
	}
	n, _, _ := dll.NewProc("ShellExecuteW").Call(0, 0, uintptr(unsafe.Pointer(target)), 0, 0, 1)
	runtime.KeepAlive(target)
	if n <= 32 {
		return fmt.Errorf("Browserstart fehlgeschlagen (%d)", n)
	}
	return nil
}
