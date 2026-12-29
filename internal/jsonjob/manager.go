// Package jsonjob owns the bounded, single-window JSON operation lifecycle.
package jsonjob

import (
	"context"
	"crypto/rand"
	"regexp"
	"sync"
	"time"

	"DevBox/internal/tools/jsonfmt"
)

const (
	Timeout     = 10 * time.Second
	Retention   = 2 * time.Second
	maxReceipts = 128
)

type Request struct {
	RequestID  string          `json:"requestId"`
	Generation int64           `json:"generation"`
	ToolID     string          `json:"toolId"`
	Payload    jsonfmt.Payload `json:"payload"`
}

type Lookup struct {
	RequestID   string `json:"requestId"`
	Generation  int64  `json:"generation"`
	ToolID      string `json:"toolId"`
	OperationID string `json:"operationId"`
}

// Receipt is the only data retained for a terminal operation.
type Receipt struct {
	RequestID   string           `json:"requestId"`
	Generation  int64            `json:"generation"`
	ToolID      string           `json:"toolId"`
	OperationID string           `json:"operationId"`
	Status      string           `json:"status"`
	Error       *jsonfmt.Problem `json:"error"`
}

type Completion struct {
	Receipt
	Result *jsonfmt.Result `json:"result"`
}

type entry struct {
	receipt Receipt
	cancel  context.CancelFunc
	expiry  *time.Timer
}

type Manager struct {
	mu                 sync.Mutex
	jobs               map[string]*entry
	active             *entry
	closed             bool
	workers            sync.WaitGroup
	emit               func(Completion)
	execute            func(context.Context, jsonfmt.Payload) (*jsonfmt.Result, *jsonfmt.Problem)
	timeout, retention time.Duration
}

func New(emit func(Completion)) *Manager {
	return &Manager{jobs: make(map[string]*entry), emit: emit, execute: jsonfmt.Execute, timeout: Timeout, retention: Retention}
}

var requestID = regexp.MustCompile("^[A-Za-z0-9_-]{1,64}$")

func reject(code string) Receipt {
	return Receipt{Status: "rejected", Error: jsonfmt.Failure(code, "Request rejected")}
}

func (m *Manager) Start(req Request) Receipt {
	if req.ToolID != "json" || !requestID.MatchString(req.RequestID) || req.Generation < 1 || req.Generation > 1<<53-1 {
		return reject("INVALID_REQUEST")
	}
	if e := req.Payload.Check(); e != nil {
		return Receipt{Status: "rejected", Error: e}
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.closed {
		return reject("UNAVAILABLE")
	}
	if m.jobs[req.RequestID] != nil {
		return reject("DUPLICATE_REQUEST")
	}
	if m.active != nil || len(m.jobs) >= maxReceipts {
		return reject("BUSY")
	}
	receipt := Receipt{RequestID: req.RequestID, Generation: req.Generation, ToolID: "json", OperationID: rand.Text(), Status: "accepted"}
	ctx, cancel := context.WithTimeout(context.Background(), m.timeout)
	job := &entry{receipt: receipt, cancel: cancel}
	m.jobs[req.RequestID] = job
	m.active = job
	m.workers.Add(1)
	go m.run(ctx, job, req.Payload)
	return receipt
}

func (m *Manager) run(ctx context.Context, job *entry, payload jsonfmt.Payload) {
	defer m.workers.Done()
	result, problem := m.execute(ctx, payload)
	payload = jsonfmt.Payload{}
	// The computation has returned. Whichever acquires mu first (cancel or
	// terminal publication) decides the race. Never cache the returned text.
	m.mu.Lock()
	if stopped := jsonfmt.Interrupted(ctx); stopped != nil {
		result, problem = nil, stopped
	}
	job.cancel()
	job.cancel = nil
	job.receipt.Status = "succeeded"
	if problem != nil {
		result = nil
		job.receipt.Error = problem
		switch problem.Code {
		case "CANCELLED":
			job.receipt.Status = "cancelled"
		case "TIMEOUT":
			job.receipt.Status = "timed_out"
		default:
			job.receipt.Status = "failed"
		}
	}
	if m.closed {
		m.active = nil
		m.mu.Unlock()
		return
	}
	done := Completion{job.receipt, result}
	id := done.RequestID
	job.expiry = time.AfterFunc(m.retention, func() {
		m.mu.Lock()
		defer m.mu.Unlock()
		if m.jobs[id] == job {
			delete(m.jobs, id)
		}
	})
	m.active = nil
	m.mu.Unlock()
	m.emit(done)
}

func (m *Manager) Lookup(key Lookup, cancel bool) Receipt {
	m.mu.Lock()
	defer m.mu.Unlock()
	if !requestID.MatchString(key.RequestID) || key.ToolID != "json" || len(key.OperationID) > 64 || key.Generation < 1 {
		return reject("INVALID_REQUEST")
	}
	job := m.jobs[key.RequestID]
	if job == nil || job.receipt.Generation != key.Generation || (key.OperationID != "" && job.receipt.OperationID != key.OperationID) {
		return reject("RESULT_STALE")
	}
	if job.cancel != nil {
		if cancel {
			job.receipt.Status = "cancelling"
			job.cancel()
		} else if job.receipt.Status == "accepted" {
			job.receipt.Status = "running"
		}
	}
	return job.receipt
}

func (m *Manager) Close() {
	m.mu.Lock()
	m.closed = true
	for _, job := range m.jobs {
		if job.cancel != nil {
			job.cancel()
		}
		if job.expiry != nil {
			job.expiry.Stop()
		}
	}
	clear(m.jobs)
	m.mu.Unlock()
	m.workers.Wait()
}
