//go:build darwin || linux

package settings

import (
	"golang.org/x/sys/unix"
	"os"
	"path/filepath"
)

func lockFile(f *os.File) error {
	return unix.Flock(int(f.Fd()), unix.LOCK_EX|unix.LOCK_NB)
}

func replace(src, dst string) error {
	dir, err := os.Open(filepath.Dir(dst))
	if err != nil {
		return err
	}
	defer dir.Close()
	if err = os.Rename(src, dst); err != nil {
		return err
	}
	// Rename has already committed. Directory sync is best effort on filesystems
	// that do not support it, and cannot roll back a successful replacement.
	_ = dir.Sync()
	return nil
}
