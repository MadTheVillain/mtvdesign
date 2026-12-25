"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * Dev workspace: a 5-view single page app (Copilot chat with a reasoning block, Repositories, Pipelines,
 * Build History, Documentation). Zero external deps, scoped `aidw-*` classes, colors from --ql-* tokens.
 *
 * The component fills its parent (width and height 100%), so give the parent a height.
 *
 *   <DevAgentWorkspace />
 *
 *   <DevAgentWorkspace
 *     initialView="view-copilot"
 *     orgName="Example Labs"
 *     mockResponder={(prompt) => `<p>Custom response for: ${prompt}</p>`}
 *     onLogout={() => auth.signOut()}
 *   />
 *
 * `mockResponder` returns HTML that is inserted as is: only return markup you trust.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';

type ViewId =
  | 'view-copilot'
  | 'view-repositories'
  | 'view-pipelines'
  | 'view-history'
  | 'view-documentation';

interface DevAgentWorkspaceProps {
  initialView?: ViewId;
  orgName?: string;
  mockResponder?: (prompt: string) => string;
  onLogout?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  reasoningState?: 'thinking' | 'thinking-more' | 'done';
  finalHTML?: string;
}

const CONTEXT_PILLS = ['Repos', 'Tickets', 'Cloud', 'Deploys'];

const WORKFLOWS: Array<{ title: string; desc: string; prompt: string; icon: React.ReactNode }> = [
  {
    title: 'Review Pull Request',
    desc: 'Analyze code changes for bugs, performance issues, and standards.',
    prompt:
      'Can you help me review the latest pull request? Please check for performance bottlenecks and standard compliance.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  },
  {
    title: 'Generate Unit Tests',
    desc: 'Automatically write comprehensive test suites for your components.',
    prompt:
      'Generate a comprehensive unit test suite using Jest and React Testing Library for the main navigation component.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
  {
    title: 'Debug Stack Trace',
    desc: 'Paste an error log to find the root cause and get a fix instantly.',
    prompt:
      'I have a memory leak in my Node.js application. Where should I start looking to debug the stack trace?',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <line x1="3" y1="9" x2="21" y2="9" />
        <line x1="9" y1="21" x2="9" y2="9" />
      </svg>
    ),
  },
];

function escapeHTML(s: string) {
  return s.replace(/[&<>'"]/g, (t) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t] || t)
  );
}

function defaultMockResponse(prompt: string): string {
  const p = prompt.toLowerCase();
  if (/review|pull request/.test(p)) {
    return `
      <p>I've reviewed the latest changes in the pull request. The logic looks sound, but there is a potential performance bottleneck in the loop.</p>
      <p>Instead of mapping over the array multiple times, you can combine the operations:</p>
      <pre><code>// Recommended Refactor
const processedData = rawData.reduce((acc, item) =&gt; {
    if (item.isValid) {
        acc.push(transform(item));
    }
    return acc;
}, []);</code></pre>
      <p>I also verified that this complies with our internal styling guidelines.</p>
    `;
  }
  if (/test|jest/.test(p)) {
    return `
      <p>Sure, here is a comprehensive test suite for the component using <code>Jest</code> and <code>React Testing Library</code>.</p>
      <pre><code>import { render, screen, fireEvent } from '@testing-library/react';
import Navigation from './Navigation';

describe('Navigation Component', () =&gt; {
  it('renders all links correctly', () =&gt; {
    render(&lt;Navigation /&gt;);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });
});</code></pre>
    `;
  }
  return `
    <p>I have analyzed your request based on the current repository context.</p>
    <p>To implement this effectively, we should ensure that the state management is decoupled from the UI components. Here is a basic structural recommendation:</p>
    <pre><code>export class StateManager {
  constructor(initialState) {
    this.state = initialState;
    this.listeners = new Set();
  }

  update(newState) {
    this.state = { ...this.state, ...newState };
    this.listeners.forEach(fn =&gt; fn(this.state));
  }
}</code></pre>
    <p>Let me know if you want me to expand on any specific part of this implementation!</p>
  `;
}

export default function DevAgentWorkspace({
  initialView = 'view-copilot',
  orgName = 'Example Labs',
  mockResponder = defaultMockResponse,
  onLogout,
}: DevAgentWorkspaceProps) {
  const [activeView, setActiveView] = useState<ViewId>(initialView);
  const [chatActive, setChatActive] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [focused, setFocused] = useState(false);
  const [selectedPills, setSelectedPills] = useState<Set<string>>(new Set());

  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    const el = scrollAreaRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, []);

  const autosize = useCallback(() => {
    const t = textareaRef.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = t.scrollHeight + 'px';
  }, []);

  useEffect(() => {
    autosize();
  }, [input, autosize]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const simulateAI = useCallback(
    (prompt: string) => {
      const id = 'ai-' + Date.now();
      setMessages((m) => [...m, { id, role: 'ai', text: prompt, reasoningState: 'thinking' }]);

      timers.current.push(window.setTimeout(() => {
        setMessages((m) =>
          m.map((msg) => (msg.id === id ? { ...msg, reasoningState: 'thinking-more' } : msg))
        );
      }, 1000));

      timers.current.push(window.setTimeout(() => {
        setMessages((m) =>
          m.map((msg) =>
            msg.id === id
              ? { ...msg, reasoningState: 'done', finalHTML: mockResponder(prompt) }
              : msg
          )
        );
      }, 2500));
    },
    [mockResponder]
  );

  const submit = useCallback(
    (raw?: string) => {
      const text = (raw ?? input).trim();
      if (!text) return;
      setChatActive(true);
      setMessages((m) => [...m, { id: 'u-' + Date.now(), role: 'user', text }]);
      setInput('');
      simulateAI(text);
    },
    [input, simulateAI]
  );

  const startNewChat = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setActiveView('view-copilot');
    setChatActive(false);
    setMessages([]);
    setInput('');
  };

  const navRoot: Array<{ id: ViewId; label: string; icon: React.ReactNode }> = [
    {
      id: 'view-copilot',
      label: 'Code Copilot',
      icon: (
        <svg viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
      ),
    },
    {
      id: 'view-repositories',
      label: 'Repositories',
      icon: (
        <svg viewBox="0 0 24 24">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      ),
    },
  ];

  return (
    <>
      <style>{CSS}</style>
      <div className={`aidw-scope ${chatActive ? 'aidw-chat-active' : ''}`}>
        <aside className="aidw-sidebar">
          <div className="aidw-sidebar-header">
            <div className="aidw-logo-box">{orgName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</div>
            <div className="aidw-header-actions">
              <button type="button" className="aidw-icon-btn" aria-label="Search">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
              <button type="button" className="aidw-icon-btn" aria-label="Toggle sidebar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <line x1="9" y1="3" x2="9" y2="21" />
                </svg>
              </button>
            </div>
          </div>

          <button type="button" className="aidw-company-name">
            {orgName}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          <button type="button" className="aidw-btn-create" onClick={startNewChat}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            New Chat
          </button>

          <nav className="aidw-nav-list">
            {navRoot.map((n) => (
              <a
                key={n.id}
                href="#"
                className={`aidw-nav-item ${activeView === n.id ? 'aidw-active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveView(n.id);
                }}
              >
                {n.icon}
                {n.label}
              </a>
            ))}

            <div className="aidw-nav-group">
              <a
                href="#"
                className={`aidw-nav-item ${activeView === 'view-pipelines' ? 'aidw-active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveView('view-pipelines');
                }}
              >
                <svg viewBox="0 0 24 24">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                Pipelines
              </a>
              <div className="aidw-nav-sublist">
                {['CI/CD Configs', 'Deployments', 'Test Suites'].map((label) => (
                  <a
                    key={label}
                    href="#"
                    className="aidw-nav-subitem"
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveView('view-pipelines');
                    }}
                  >
                    {label}
                  </a>
                ))}
              </div>
            </div>

            <a
              href="#"
              className={`aidw-nav-item ${activeView === 'view-history' ? 'aidw-active' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                setActiveView('view-history');
              }}
            >
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              Build History
            </a>
            <a
              href="#"
              className={`aidw-nav-item ${activeView === 'view-documentation' ? 'aidw-active' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                setActiveView('view-documentation');
              }}
            >
              <svg viewBox="0 0 24 24">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              Documentation
            </a>
          </nav>

          <div className="aidw-sidebar-footer">
            <a
              href="#"
              className="aidw-nav-item aidw-text-danger"
              onClick={(e) => {
                e.preventDefault();
                onLogout?.();
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Logout
            </a>
          </div>
        </aside>

        <main className="aidw-main-content">
          {/* VIEW: COPILOT */}
          <div className={`aidw-app-view ${activeView === 'view-copilot' ? 'aidw-active-view' : ''}`}>
            <div ref={scrollAreaRef} className="aidw-scrollable-area">
              {!chatActive && (
                <>
                  <div className="aidw-landing-view aidw-center-container">
                    <svg className="aidw-main-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <line x1="12" y1="2" x2="12" y2="22" />
                      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                      <line x1="2" y1="12" x2="22" y2="12" />
                      <line x1="4.93" y1="19.07" x2="19.07" y2="4.93" />
                    </svg>
                    <h1 className="aidw-title">Welcome to your dev workspace</h1>
                    <p className="aidw-subtitle">Accelerate your coding, debugging, and deployments.</p>
                  </div>

                  <div className="aidw-context-pills">
                    {CONTEXT_PILLS.map((label) => {
                      const on = selectedPills.has(label);
                      return (
                        <button
                          type="button"
                          key={label}
                          aria-pressed={on}
                          className={`aidw-pill-dashed ${on ? 'aidw-selected' : ''}`}
                          onClick={() =>
                            setSelectedPills((prev) => {
                              const next = new Set(prev);
                              if (next.has(label)) next.delete(label);
                              else next.add(label);
                              return next;
                            })
                          }
                        >
                          {label}
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                            <line x1="5" y1="12" x2="19" y2="12" />
                            {!on && <line x1="12" y1="5" x2="12" y2="19" />}
                          </svg>
                        </button>
                      );
                    })}
                  </div>

                  <div className="aidw-workflows-section">
                    <div className="aidw-workflows-header">
                      <svg viewBox="0 0 24 24">
                        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                      </svg>
                      Recommended Workflows
                    </div>
                    <div className="aidw-workflow-grid">
                      {WORKFLOWS.map((w) => (
                        <button
                          type="button"
                          key={w.title}
                          className="aidw-workflow-card"
                          onClick={() => submit(w.prompt)}
                        >
                          <div className="aidw-card-icon">{w.icon}</div>
                          <div>
                            <h3>{w.title}</h3>
                            <p>{w.desc}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {chatActive && (
                <div className="aidw-chat-history-view">
                  {messages.map((m) => (
                    <ChatBubble key={m.id} msg={m} />
                  ))}
                </div>
              )}
            </div>

            <div className="aidw-chat-input-wrapper">
              <div className="aidw-center-container">
                <div className={`aidw-chat-box ${focused ? 'aidw-focused' : ''}`}>
                  <div className="aidw-chat-top-bar">
                    <button className="aidw-top-btn" type="button">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                      </svg>
                      Select Repo
                    </button>
                    <button className="aidw-top-btn" type="button">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                      </svg>
                      Set Branch / PR
                    </button>
                    <div className="aidw-model-select">
                      <svg viewBox="0 0 24 24">
                        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
                      </svg>
                      Model A
                    </div>
                  </div>
                  <textarea
                    ref={textareaRef}
                    className="aidw-textarea"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        submit();
                      }
                    }}
                    placeholder="Ask the agent to generate code, review PRs, or debug..."
                    aria-label="Message"
                    spellCheck={false}
                    rows={1}
                  />
                  <div className="aidw-chat-bottom-bar">
                    <button className="aidw-pill-btn aidw-btn-gray" type="button">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="16" />
                        <line x1="8" y1="12" x2="16" y2="12" />
                      </svg>
                      Attach files
                    </button>
                    <button className="aidw-pill-btn aidw-btn-blue" type="button">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <circle cx="12" cy="12" r="10" />
                        <line x1="2" y1="12" x2="22" y2="12" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                      Web Search
                    </button>
                    <button
                      className={`aidw-btn-submit ${input.trim() ? 'aidw-active' : ''}`}
                      type="button"
                      aria-label="Send"
                      disabled={!input.trim()}
                      onClick={() => submit()}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <line x1="12" y1="19" x2="12" y2="5" />
                        <polyline points="5 12 12 5 19 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* VIEW: REPOSITORIES */}
          <div className={`aidw-app-view ${activeView === 'view-repositories' ? 'aidw-active-view' : ''}`}>
            <div className="aidw-view-header">
              <h2 className="aidw-view-title">Repositories</h2>
              <div className="aidw-view-actions">
                <div className="aidw-search-bar">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input type="text" aria-label="Search repositories" placeholder="Search repositories..." />
                </div>
                <button type="button" className="aidw-btn-create aidw-btn-create-inline">New Repository</button>
              </div>
            </div>
            <div className="aidw-view-content">
              <div className="aidw-repo-grid">
                {[
                  { name: 'core-engine', desc: 'Core engine for processing reasoning pipelines and tool orchestration.', lang: 'a', langLabel: 'Alpha', updated: '2h ago' },
                  { name: 'ui-kit', desc: 'Component library for the web interfaces.', lang: 'a', langLabel: 'Alpha', updated: '5h ago' },
                  { name: 'data-pipeline', desc: 'Fast microservice for telemetry ingestion.', lang: 'b', langLabel: 'Beta', updated: '1d ago' },
                  { name: 'eval-scripts', desc: 'Benchmark and evaluation scripts for model outputs.', lang: 'c', langLabel: 'Gamma', updated: '3d ago' },
                ].map((r) => (
                  <div key={r.name} className="aidw-repo-card" tabIndex={0}>
                    <div className="aidw-repo-title">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                      </svg>
                      {r.name}
                    </div>
                    <div className="aidw-repo-desc">{r.desc}</div>
                    <div className="aidw-repo-meta">
                      <div className="aidw-lang-pill">
                        <span className={`aidw-lang-dot aidw-lang-${r.lang}`} /> {r.langLabel}
                      </div>
                      <div>Updated {r.updated}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* VIEW: PIPELINES */}
          <div className={`aidw-app-view ${activeView === 'view-pipelines' ? 'aidw-active-view' : ''}`}>
            <div className="aidw-view-header">
              <h2 className="aidw-view-title">Active Pipelines</h2>
              <div className="aidw-view-actions">
                <button type="button" className="aidw-pill-btn aidw-btn-gray">Filter: All Branches</button>
              </div>
            </div>
            <div className="aidw-view-content">
              <div className="aidw-pipeline-list">
                <PipelineRow
                  status="running"
                  name="Deploy to Production"
                  branch="main"
                  hash="#a8c4f92"
                  msg="feat: add routing views"
                  statusLabel="Running"
                  duration="01m 24s"
                />
                <PipelineRow
                  status="success"
                  name="E2E Integration Tests"
                  branch="feature/chat-ux"
                  hash="#b391d1a"
                  msg="fix: textarea resize bug"
                  statusLabel="Success"
                  duration="04m 12s"
                />
                <PipelineRow
                  status="failed"
                  name="Build Microservice"
                  branch="main"
                  hash="#9c231ff"
                  msg="chore: update dependencies"
                  statusLabel="Failed"
                  duration="00m 45s"
                />
              </div>
            </div>
          </div>

          {/* VIEW: HISTORY */}
          <div className={`aidw-app-view ${activeView === 'view-history' ? 'aidw-active-view' : ''}`}>
            <div className="aidw-view-header">
              <h2 className="aidw-view-title">Build History</h2>
              <div className="aidw-view-actions">
                <div className="aidw-search-bar">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input type="text" aria-label="Search logs" placeholder="Search logs..." />
                </div>
              </div>
            </div>
            <div className="aidw-view-content">
              <div className="aidw-history-table-wrapper">
                <table className="aidw-history-table">
                  <thead>
                    <tr>
                      <th>Build ID</th>
                      <th>Repository</th>
                      <th>Trigger</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { id: '#BLD-8912', repo: 'core-engine', trigger: <>Commit <span className="aidw-muted">#a8c4f92</span></>, ok: true, date: 'Aug 29, 14:32' },
                      { id: '#BLD-8911', repo: 'ui-kit', trigger: 'Manual Trigger', ok: true, date: 'Aug 29, 11:15' },
                      { id: '#BLD-8910', repo: 'data-pipeline', trigger: <>Commit <span className="aidw-muted">#9c231ff</span></>, ok: false, date: 'Aug 28, 09:45' },
                      { id: '#BLD-8909', repo: 'core-engine', trigger: 'Scheduled', ok: true, date: 'Aug 28, 00:00' },
                    ].map((r) => (
                      <tr key={r.id}>
                        <td className="aidw-mono">{r.id}</td>
                        <td>{r.repo}</td>
                        <td>{r.trigger}</td>
                        <td>
                          <span className={`aidw-badge ${r.ok ? 'aidw-badge-success' : 'aidw-badge-failed'}`}>
                            {r.ok ? 'Success' : 'Failed'}
                          </span>
                        </td>
                        <td>{r.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* VIEW: DOCUMENTATION */}
          <div className={`aidw-app-view ${activeView === 'view-documentation' ? 'aidw-active-view' : ''}`}>
            <div className="aidw-view-header">
              <h2 className="aidw-view-title">Documentation Library</h2>
              <div className="aidw-view-actions">
                <button type="button" className="aidw-pill-btn aidw-btn-blue">Upload Doc</button>
              </div>
            </div>
            <div className="aidw-view-content">
              <div className="aidw-doc-grid">
                {[
                  { label: 'API References', count: 12 },
                  { label: 'Component Guidelines', count: 24 },
                  { label: 'Deployment Notes', count: 8 },
                  { label: 'Security Notes', count: 3 },
                ].map((d) => (
                  <div key={d.label} className="aidw-doc-folder" tabIndex={0}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                    </svg>
                    <div>
                      <span>{d.label}</span>
                      <div className="aidw-doc-meta">{d.count} Articles</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}

function ChatBubble({ msg }: { msg: ChatMessage }) {
  if (msg.role === 'user') {
    return (
      <div className="aidw-chat-message aidw-user">
        <div className="aidw-message-content" dangerouslySetInnerHTML={{ __html: escapeHTML(msg.text) }} />
      </div>
    );
  }
  const isDone = msg.reasoningState === 'done';
  const thoughtHTML =
    msg.reasoningState === 'thinking'
      ? 'Analyzing context from Repositories...<br>Identifying intent...'
      : 'Analyzing context from Repositories...<br>Identifying intent...<br>Generating optimal code structure...<br>Formatting response.';

  return (
    <div className="aidw-chat-message aidw-ai">
      <div className="aidw-message-avatar aidw-ai-avatar" aria-hidden="true">AI</div>
      <div className="aidw-message-content">
        <div className="aidw-reasoning-block">
          <details open={!isDone}>
            <summary>
              {isDone ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg className="aidw-thinking-pulse" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
                </svg>
              )}
              <span>{isDone ? 'Thought Process (2.5s)' : 'Reasoning...'}</span>
            </summary>
            <div className="aidw-thought-content" dangerouslySetInnerHTML={{ __html: thoughtHTML }} />
          </details>
        </div>
        {isDone && msg.finalHTML && (
          <div className="aidw-final-response" dangerouslySetInnerHTML={{ __html: msg.finalHTML }} />
        )}
      </div>
    </div>
  );
}

function PipelineRow({
  status,
  name,
  branch,
  hash,
  msg,
  statusLabel,
  duration,
}: {
  status: 'running' | 'success' | 'failed';
  name: string;
  branch: string;
  hash: string;
  msg: string;
  statusLabel: string;
  duration: string;
}) {
  const iconMap = {
    running: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <line x1="12" y1="2" x2="12" y2="6" />
        <line x1="12" y1="18" x2="12" y2="22" />
        <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
        <line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
        <line x1="2" y1="12" x2="6" y2="12" />
        <line x1="18" y1="12" x2="22" y2="12" />
        <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" />
        <line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
      </svg>
    ),
    success: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
        <polyline points="20 6 9 17 4 12" />
      </svg>
    ),
    failed: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    ),
  };
  return (
    <div className="aidw-pipeline-item" tabIndex={0}>
      <div className="aidw-pipe-left">
        <div className={`aidw-status-icon aidw-status-${status}`}>{iconMap[status]}</div>
        <div className="aidw-pipe-details">
          <h4>{name}</h4>
          <p>
            <span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="6" y1="3" x2="6" y2="15" />
                <circle cx="18" cy="6" r="3" />
                <circle cx="6" cy="18" r="3" />
                <path d="M18 9a9 9 0 0 1-9 9" />
              </svg>
              {branch}
            </span>
            <span>{hash}</span>
            <span>{msg}</span>
          </p>
        </div>
      </div>
      <div className="aidw-pipe-right">
        <div className="aidw-pipe-status">{statusLabel}</div>
        <div>{duration}</div>
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ boxSizing: 'border-box', width: '100%', height: '100vh', minHeight: 560, padding: 36 }}>
      <div style={{ width: '100%', height: '100%', borderRadius: 'var(--ql-r-4, 24px)', overflow: 'hidden', boxShadow: 'var(--ql-lift, 0 24px 50px -16px rgba(17,17,16,.28))' }}>
        <DevAgentWorkspace />
      </div>
    </div>
  );
}

const CSS = `.aidw-scope {
  --sidebar-bg: var(--ql-bg, #f3f2ee);
  --main-bg: var(--ql-surface-1, #faf9f6);
  --pure-white: var(--ql-surface-1, #faf9f6);
  --top-bar-bg: var(--ql-surface-2, #eeede8);
  --text-dark: var(--ql-text, #111110);
  --text-muted: var(--ql-text-2, #4a4944);
  --text-light: var(--ql-text-3, #6d6b64);
  --border-light: var(--ql-hairline, rgba(17,17,16,.1));
  --border-dashed: var(--ql-hairline-strong, rgba(17,17,16,.22));
  --hover-bg: var(--ql-surface-3, #e5e3dc);
  --active-nav-bg: var(--ql-surface-3, #e5e3dc);
  --mono: var(--ql-font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 520px;
  display: flex;
  overflow: hidden;
  font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif);
  color: var(--text-dark);
  background: var(--main-bg);
  -webkit-font-smoothing: antialiased;
}
:where(.aidw-scope), :where(.aidw-scope *), :where(.aidw-scope *)::before, :where(.aidw-scope *)::after { box-sizing: border-box; margin: 0; padding: 0; }
:where(.aidw-scope) button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; text-align: inherit; }
.aidw-scope :focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }

.aidw-sidebar {
  width: 260px;
  background: var(--sidebar-bg);
  border-right: 1px solid var(--border-light);
  display: flex;
  flex-direction: column;
  padding: 24px 16px;
  flex-shrink: 0;
  z-index: 10;
  overflow-y: auto;
}
.aidw-sidebar-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.aidw-logo-box { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font-size: 0.75rem; font-weight: 600; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: var(--ql-r-1, 8px); letter-spacing: 0.5px; }
.aidw-header-actions { display: flex; gap: 0; margin-right: -10px; color: var(--text-light); }
.aidw-icon-btn { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: var(--ql-r-pill, 999px); transition: color calc(var(--ql-m-move, 400ms) * 0.5), background calc(var(--ql-m-move, 400ms) * 0.5); }
.aidw-icon-btn svg { width: 16px; height: 16px; }
.aidw-icon-btn:hover { color: var(--text-dark); background: var(--hover-bg); }

.aidw-company-name { font-size: 0.85rem; font-weight: 500; display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; cursor: pointer; min-height: 44px; width: 100%; }
.aidw-company-name svg { width: 14px; height: 14px; color: var(--text-muted); }

.aidw-btn-create {
  background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); border: none; border-radius: var(--ql-r-pill, 999px);
  min-height: 44px; padding: 8px; width: 100%; font-size: 0.8rem; font-weight: 500; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 24px;
  transition: background calc(var(--ql-m-move, 400ms) * 0.5); font-family: inherit;
}
.aidw-btn-create:hover { opacity: .88; }
.aidw-btn-create-inline { width: auto; padding: 8px 16px; margin-bottom: 0; }

.aidw-nav-list { display: flex; flex-direction: column; gap: 4px; }
.aidw-nav-item {
  display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 6px 12px; border-radius: var(--ql-r-2, 12px);
  color: var(--text-muted); text-decoration: none;
  font-size: 0.8rem; font-weight: 500;
  transition: all calc(var(--ql-m-move, 400ms) * 0.5) ease; cursor: pointer;
}
.aidw-nav-item svg { width: 16px; height: 16px; stroke-width: 1.5; fill: none; stroke: currentColor; }
.aidw-nav-item:hover, .aidw-nav-subitem:hover { background: var(--hover-bg); color: var(--text-dark); }
.aidw-nav-item.aidw-active, .aidw-nav-subitem.aidw-active { background: var(--active-nav-bg); color: var(--text-dark); }

.aidw-nav-group { display: flex; flex-direction: column; margin: 4px 0; }
.aidw-nav-sublist {
  display: flex; flex-direction: column;
  margin-left: 20px; padding-left: 8px;
  border-left: 1px solid var(--border-light);
  margin-top: 4px; gap: 0;
}
.aidw-nav-subitem {
  text-decoration: none; color: var(--text-light);
  font-size: 0.75rem; min-height: 44px; display: flex; align-items: center; padding: 6px 8px; border-radius: var(--ql-r-1, 8px);
  transition: all calc(var(--ql-m-move, 400ms) * 0.5); cursor: pointer;
}

.aidw-sidebar-footer { margin-top: auto; padding-top: 16px; border-top: 1px dashed var(--border-light); }
.aidw-text-danger { color: var(--ql-down, #b3261e) !important; }
.aidw-text-danger:hover { background: var(--ql-down-wash, rgba(179,38,30,.08)) !important; }

.aidw-main-content { flex-grow: 1; display: flex; flex-direction: column; background: var(--main-bg); height: 100%; min-width: 0; position: relative; }
.aidw-app-view { display: none; flex-direction: column; width: 100%; height: 100%; }
.aidw-app-view.aidw-active-view { display: flex; }

.aidw-scrollable-area {
  flex-grow: 1; overflow-y: auto; padding: 80px 40px 20px;
  display: flex; flex-direction: column; align-items: center;
  scroll-behavior: smooth;
}
.aidw-chat-input-wrapper { padding: 0 40px 40px; display: flex; justify-content: center; background: var(--main-bg); flex-shrink: 0; width: 100%; }
.aidw-center-container { width: 100%; max-width: 720px; display: flex; flex-direction: column; margin: 0 auto; }

.aidw-landing-view { align-items: center; text-align: center; margin-bottom: 24px; animation: aidw-fadeIn calc(var(--ql-m-move, 400ms) * 1) ease; }
.aidw-main-icon { width: 28px; height: 28px; margin-bottom: 24px; color: var(--text-dark); }
.aidw-title { font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: var(--ql-t-28, 1.75rem); font-weight: 600; margin-bottom: 8px; letter-spacing: -0.03em; }
.aidw-subtitle { color: var(--text-muted); font-size: 0.85rem; font-weight: 400; margin-bottom: 24px; }

.aidw-chat-history-view { display: flex; flex-direction: column; padding-bottom: 20px; width: 100%; max-width: 720px; }
.aidw-scope.aidw-chat-active .aidw-scrollable-area { padding-top: 40px; }

.aidw-chat-message { display: flex; gap: 16px; margin-bottom: 32px; animation: aidw-slideUp calc(var(--ql-m-move, 400ms) * 0.75) ease forwards; opacity: 0; transform: translateY(10px); }
.aidw-chat-message.aidw-user { justify-content: flex-end; }
.aidw-message-avatar { width: 28px; height: 28px; border-radius: 4px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 0.7rem; font-weight: 600; }
.aidw-ai-avatar { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); border-radius: var(--ql-r-1, 8px); }
.aidw-message-content { max-width: 85%; font-size: 0.9rem; line-height: 1.6; color: var(--text-dark); }
.aidw-user .aidw-message-content { background: var(--sidebar-bg); padding: 12px 16px; border-radius: var(--ql-r-3, 16px); border-bottom-right-radius: var(--ql-r-1, 8px); }
.aidw-message-content p { margin-bottom: 12px; }
.aidw-message-content p:last-child { margin-bottom: 0; }
.aidw-message-content pre { background: var(--sidebar-bg); padding: 12px; border-radius: var(--ql-r-2, 12px); font-family: var(--mono); font-size: 0.8rem; overflow-x: auto; margin-bottom: 12px; border: 1px solid var(--border-light); }
.aidw-message-content code { font-family: var(--mono); font-size: 0.8rem; background: var(--sidebar-bg); padding: 2px 4px; border-radius: var(--ql-r-1, 8px); }

.aidw-reasoning-block { margin-bottom: 16px; border-left: 2px solid var(--border-dashed); padding-left: 12px; color: var(--text-muted); font-size: 0.8rem; }
.aidw-reasoning-block details summary { cursor: pointer; display: flex; align-items: center; gap: 8px; font-weight: 500; outline: none; list-style: none; }
.aidw-reasoning-block details summary::-webkit-details-marker { display: none; }
.aidw-reasoning-block details summary::marker { display: none; }
.aidw-thinking-pulse { animation: aidw-pulse calc(var(--ql-m-move, 400ms) * 3.75) infinite; color: var(--text-dark); }
.aidw-thought-content { margin-top: 8px; font-family: var(--mono); font-size: 0.75rem; opacity: 0.8; }
.aidw-final-response { animation: aidw-fadeIn calc(var(--ql-m-move, 400ms) * 1.25) ease; }

@keyframes aidw-pulse { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }
@keyframes aidw-slideUp { to { opacity: 1; transform: translateY(0); } }
@keyframes aidw-fadeIn { from { opacity: 0; } to { opacity: 1; } }

.aidw-chat-box {
  border: 1px solid var(--border-light); border-radius: var(--ql-r-3, 16px);
  background: var(--pure-white);
  box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09));
  display: flex; flex-direction: column;
  transition: border-color calc(var(--ql-m-move, 400ms) * 0.75), box-shadow calc(var(--ql-m-move, 400ms) * 0.75);
  overflow: hidden; width: 100%;
}
.aidw-chat-box.aidw-focused { border-color: var(--ql-hairline-strong, rgba(17,17,16,.22)); box-shadow: var(--ql-lift, 0 24px 50px -16px rgba(17,17,16,.28)); }

.aidw-chat-top-bar { display: flex; align-items: center; gap: 16px; padding: 0 16px; background: var(--top-bar-bg); border-bottom: 1px solid var(--border-light); }
.aidw-top-btn { background: none; border: none; min-height: 44px; display: flex; align-items: center; gap: 6px; color: var(--text-muted); font-size: 0.75rem; font-weight: 500; cursor: pointer; transition: color calc(var(--ql-m-move, 400ms) * 0.5); font-family: inherit; }
.aidw-top-btn svg { width: 14px; height: 14px; }
.aidw-top-btn:hover { color: var(--text-dark); }
.aidw-model-select { margin-left: auto; display: flex; align-items: center; gap: 6px; color: var(--text-dark); font-size: 0.75rem; font-weight: 500; cursor: pointer; }
.aidw-model-select svg { width: 14px; height: 14px; color: var(--text-muted); fill: none; stroke: currentColor; stroke-width: 2; }

.aidw-textarea {
  width: 100%; border: none; resize: none; outline: none;
  padding: 16px; min-height: 80px; max-height: 250px;
  font-size: 0.85rem; font-family: inherit; color: var(--text-dark);
  line-height: 1.5; background: var(--pure-white);
  overflow-y: hidden;
}
.aidw-textarea::placeholder { color: var(--text-light); font-weight: 400; }
.aidw-textarea:focus-visible { outline: none; }

.aidw-chat-bottom-bar { display: flex; align-items: center; gap: 10px; padding: 10px 16px; background: var(--pure-white); }
.aidw-pill-btn {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 44px; padding: 6px 16px; border-radius: var(--ql-r-pill, 999px); border: none;
  font-size: 0.75rem; font-weight: 500; cursor: pointer;
  transition: all calc(var(--ql-m-move, 400ms) * 0.5) ease; font-family: inherit;
}
.aidw-pill-btn svg { width: 14px; height: 14px; }
.aidw-btn-gray { background: var(--top-bar-bg); color: var(--text-dark); border: 1px solid var(--border-light); }
.aidw-btn-gray:hover { background: var(--hover-bg); }
.aidw-btn-blue { background: var(--ql-surface-3, #e5e3dc); color: var(--text-dark); }
.aidw-btn-blue:hover { background: var(--ql-hairline-strong, rgba(17,17,16,.22)); }

.aidw-btn-submit {
  margin-left: auto; width: 44px; height: 44px; border-radius: var(--ql-r-pill, 999px);
  background: var(--ql-surface-3, #e5e3dc); color: var(--text-light); border: none;
  display: flex; align-items: center; justify-content: center;
  cursor: not-allowed; transition: all calc(var(--ql-m-move, 400ms) * 0.5);
}
.aidw-btn-submit.aidw-active { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); cursor: pointer; }
.aidw-btn-submit.aidw-active:hover { opacity: .88; }
.aidw-btn-submit svg { width: 16px; height: 16px; }

.aidw-context-pills { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 48px; width: 100%; max-width: 720px; justify-content: center; }
.aidw-pill-dashed {
  min-height: 44px; padding: 6px 16px; font-size: 0.75rem; font-weight: 500;
  color: var(--text-muted); border: 1px dashed var(--border-dashed);
  border-radius: var(--ql-r-pill, 999px); background: var(--pure-white); cursor: pointer;
  transition: all calc(var(--ql-m-move, 400ms) * 0.5); display: inline-flex; align-items: center; gap: 4px;
}
.aidw-pill-dashed:hover { color: var(--text-dark); border-color: var(--text-light); background: var(--main-bg); }
.aidw-pill-dashed.aidw-selected { border-color: var(--text-dark); border-style: solid; color: var(--text-dark); background: var(--sidebar-bg); }

.aidw-workflows-section { width: 100%; max-width: 720px; }
.aidw-workflows-header { display: flex; align-items: center; gap: 8px; font-size: 0.8rem; font-weight: 600; color: var(--text-dark); margin-bottom: 16px; }
.aidw-workflows-header svg { width: 14px; height: 14px; fill: currentColor; }
.aidw-workflow-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.aidw-workflow-card {
  background: var(--pure-white); border: 1px solid var(--border-light);
  border-radius: var(--ql-r-3, 16px); padding: 16px; text-align: left;
  cursor: pointer; transition: all calc(var(--ql-m-move, 400ms) * 0.5) ease;
  display: flex; flex-direction: column; gap: 10px; box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09));
}
.aidw-workflow-card:hover { border-color: var(--border-dashed); box-shadow: var(--ql-lift, 0 24px 50px -16px rgba(17,17,16,.28)); transform: translateY(-2px); }
.aidw-card-icon { width: 28px; height: 28px; border-radius: var(--ql-r-1, 8px); background: var(--top-bar-bg); display: flex; align-items: center; justify-content: center; color: var(--text-dark); }
.aidw-card-icon svg { width: 14px; height: 14px; }
.aidw-workflow-card h3 { font-size: 0.8rem; font-weight: 600; color: var(--text-dark); }
.aidw-workflow-card p { font-size: 0.7rem; color: var(--text-muted); line-height: 1.4; }

.aidw-view-header { padding: 32px 40px 16px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-light); background: var(--main-bg); flex-shrink: 0; }
.aidw-view-title { font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: calc(var(--ql-t-20, 1.25rem) * 1.2); font-weight: 600; letter-spacing: -0.03em; color: var(--text-dark); }
.aidw-view-actions { display: flex; gap: 12px; align-items: center; }
.aidw-search-bar { display: flex; align-items: center; gap: 8px; padding: 0 14px; min-height: 44px; background: var(--sidebar-bg); border: 1px solid var(--border-light); border-radius: var(--ql-r-pill, 999px); width: 240px; }
.aidw-search-bar svg { width: 14px; height: 14px; color: var(--text-muted); }
.aidw-search-bar input { border: none; background: transparent; outline: none; font-size: 0.75rem; width: 100%; color: var(--text-dark); font-family: inherit; }
.aidw-view-content { padding: 24px 40px; overflow-y: auto; flex-grow: 1; }

.aidw-repo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
.aidw-repo-card {
  background: var(--pure-white); border: 1px solid var(--border-light);
  border-radius: var(--ql-r-3, 16px); padding: 20px;
  display: flex; flex-direction: column; gap: 12px;
  transition: calc(var(--ql-m-move, 400ms) * 0.5); cursor: pointer;
}
.aidw-repo-card:hover { border-color: var(--border-dashed); box-shadow: var(--ql-lift, 0 24px 50px -16px rgba(17,17,16,.28)); transform: translateY(-2px); }
.aidw-repo-title { font-size: 0.9rem; font-weight: 600; color: var(--text-dark); display: flex; align-items: center; gap: 8px; }
.aidw-repo-title svg { width: 14px; height: 14px; color: var(--text-muted); }
.aidw-repo-desc { font-size: 0.75rem; color: var(--text-muted); line-height: 1.5; }
.aidw-repo-meta { display: flex; align-items: center; justify-content: space-between; font-size: 0.7rem; color: var(--text-muted); margin-top: auto; padding-top: 16px; border-top: 1px dashed var(--border-dashed); }
.aidw-lang-pill { display: flex; align-items: center; gap: 6px; }
.aidw-lang-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
.aidw-lang-a { background: var(--ql-text, #111110); }
.aidw-lang-b { background: var(--ql-text-3, #6d6b64); }
.aidw-lang-c { background: var(--ql-hairline-strong, rgba(17,17,16,.22)); }

.aidw-pipeline-list { display: flex; flex-direction: column; gap: 12px; }
.aidw-pipeline-item { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; background: var(--pure-white); border: 1px solid var(--border-light); border-radius: var(--ql-r-2, 12px); cursor: pointer; transition: background calc(var(--ql-m-move, 400ms) * 0.5); }
.aidw-pipeline-item:hover { background: var(--top-bar-bg); }
.aidw-pipe-left { display: flex; align-items: center; gap: 16px; }
.aidw-status-icon { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
.aidw-status-success { background: var(--ql-up-wash, rgba(11,110,77,.09)); color: var(--ql-up, #0b6e4d); }
.aidw-status-failed { background: var(--ql-down-wash, rgba(179,38,30,.08)); color: var(--ql-down, #b3261e); }
.aidw-status-running { background: var(--ql-surface-3, #e5e3dc); color: var(--text-dark); }
.aidw-status-running svg { animation: aidw-spin calc(var(--ql-m-move, 400ms) * 5) linear infinite; }
.aidw-pipe-details h4 { font-size: 0.85rem; font-weight: 500; color: var(--text-dark); margin-bottom: 4px; }
.aidw-pipe-details p { font-size: 0.75rem; color: var(--text-muted); display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.aidw-pipe-details span { display: flex; align-items: center; gap: 4px; }
.aidw-pipe-right { font-size: 0.75rem; color: var(--text-muted); text-align: right; }
.aidw-pipe-status { color: var(--text-dark); font-weight: 500; font-size: 0.8rem; margin-bottom: 4px; }
@keyframes aidw-spin { 100% { transform: rotate(360deg); } }

.aidw-history-table-wrapper { background: var(--pure-white); border: 1px solid var(--border-light); border-radius: var(--ql-r-3, 16px); overflow: hidden; }
.aidw-history-table { width: 100%; border-collapse: collapse; text-align: left; }
.aidw-history-table th { padding: 16px 20px; font-size: 0.75rem; font-weight: 600; color: var(--text-muted); border-bottom: 1px solid var(--border-light); background: var(--top-bar-bg); text-transform: uppercase; letter-spacing: 0.5px; }
.aidw-history-table td { padding: 16px 20px; font-size: 0.8rem; color: var(--text-dark); border-bottom: 1px dashed var(--border-dashed); }
.aidw-history-table tr:last-child td { border-bottom: none; }
.aidw-history-table tr:hover td { background: var(--top-bar-bg); }
.aidw-mono { font-family: var(--mono); }
.aidw-muted { color: var(--text-muted); }
.aidw-badge { padding: 4px 10px; border-radius: var(--ql-r-pill, 999px); font-size: 0.7rem; font-weight: 600; }
.aidw-badge-success { background: var(--ql-up-wash, rgba(11,110,77,.09)); color: var(--ql-up, #0b6e4d); }
.aidw-badge-failed { background: var(--ql-down-wash, rgba(179,38,30,.08)); color: var(--ql-down, #b3261e); }

.aidw-doc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
.aidw-doc-folder {
  display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 24px;
  background: var(--pure-white); border: 1px solid var(--border-light); border-radius: var(--ql-r-3, 16px);
  cursor: pointer; transition: calc(var(--ql-m-move, 400ms) * 0.5); text-align: center;
}
.aidw-doc-folder:hover { border-color: var(--border-dashed); box-shadow: var(--ql-lift, 0 24px 50px -16px rgba(17,17,16,.28)); transform: translateY(-2px); }
.aidw-doc-folder svg { width: 32px; height: 32px; color: var(--text-muted); stroke-width: 1.5; }
.aidw-doc-folder:hover svg { color: var(--text-dark); }
.aidw-doc-folder span { font-size: 0.85rem; font-weight: 500; color: var(--text-dark); }
.aidw-doc-meta { font-size: 0.7rem; color: var(--text-muted); }

@media (max-width: 900px) {
  .aidw-sidebar { width: 220px; padding: 16px 12px; }
  .aidw-workflow-grid { grid-template-columns: 1fr; }
  .aidw-scrollable-area, .aidw-view-content { padding-left: 20px; padding-right: 20px; }
  .aidw-chat-input-wrapper { padding: 0 16px 24px; }
}

@media (prefers-reduced-motion: reduce) {
  .aidw-scope *, .aidw-scope *::before, .aidw-scope *::after { transition-duration: .01ms !important; }
  .aidw-chat-message { animation: none; opacity: 1; transform: none; }
  .aidw-thinking-pulse { animation: none; opacity: 0.7; }
  .aidw-status-running svg { animation: none; }
  .aidw-workflow-card:hover, .aidw-repo-card:hover, .aidw-doc-folder:hover { transform: none; }
  .aidw-final-response { animation: none; }
}
`;
